import { isolate } from '../lib/format';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Sparkles, FilePlus2 } from 'lucide-react';
import { api, formatRiyadh } from '../api';
import { useAuth } from '../auth';
import { Button } from '../naf/ui/button';
import { Badge } from '../naf/ui/badge';
import { FieldMessage } from '../naf/ui/field';

// خلاصة الأخبار — عرض العناصر المجلوبة مع «تحويل إلى مسودة» وخيار الصياغة عبر Claude.
export default function News() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [news, setNews] = useState<any[]>([]);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  function load() {
    api.get('/rss/news').then((d) => setNews(d.news));
  }
  useEffect(load, []);

  async function refresh() {
    setMsg('جارٍ التحديث…');
    try {
      const d = await api.post('/rss/refresh');
      const failed = (d.feeds || []).filter((f: any) => f.error);
      if (failed.length) {
        setMsg(`أُضيف ${isolate(d.added)} خبراً. تعذّر جلب ${isolate(failed.length)} خلاصة: ${failed.map((f: any) => f.error).join(' | ')}`);
      } else if (d.added === 0) {
        setMsg('لا أخبار جديدة — كل العناصر مجلوبة مسبقاً.');
      } else {
        setMsg(`تم جلب ${isolate(d.added)} خبراً جديداً`);
      }
      load();
    } catch (e: any) {
      setMsg(e.message);
    }
  }

  async function toDraft(item: any, rewrite: boolean) {
    setBusy(item.id);
    try {
      let body = `<p>${(item.summary || '').replace(/\n/g, '<br/>')}</p><p><a href="${item.link}">${item.link}</a></p>`;
      if (rewrite) {
        const d = await api.post(`/rss/news/${item.id}/rewrite`, { length: 'medium' });
        body = `<p>${d.text.replace(/\n/g, '<br/>')}</p>`;
      }
      const params = new URLSearchParams({ news: item.id, title: item.title || 'خبر', body });
      navigate(`/editor?${params.toString()}`);
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 'var(--space-4)' }}>
        <div>
          <h1 className="page-title">خلاصة الأخبار</h1>
          <p className="page-sub" style={{ margin: 0 }}>أخبار من خلاصات RSS المعتمدة</p>
        </div>
        <div className="spacer" />
        {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
        {can('settings.manage') && <Button variant="outline" onClick={refresh}><RefreshCw size={20} /> تحديث الآن</Button>}
      </div>

      <div className="grid cols-2">
        {news.map((n) => (
          <div className="card" key={n.id}>
            <div className="row" style={{ marginBottom: 'var(--space-1)' }}>
              <Badge>{n.feed_title || 'RSS'}</Badge>
              <div className="spacer" />
              <span className="muted" style={{ fontSize: 'var(--text-xs)' }}>{formatRiyadh(n.published_at || n.created_at)}</span>
            </div>
            <a href={n.link} target="_blank" rel="noreferrer"><strong>{n.title}</strong></a>
            <p className="muted" style={{ fontSize: 'var(--text-xs)', maxHeight: 'calc(var(--spacing) * 17)', overflow: 'hidden' }}>{stripHtml(n.summary)}</p>
            <div className="row">
              {n.converted_post_id ? (
                <Badge variant="success">حوّل إلى مسودة</Badge>
              ) : can('draft.edit') ? (
                <>
                  <Button variant="outline" disabled={!!busy} onClick={() => toDraft(n, false)}>
                    <FilePlus2 size={20} /> تحويل إلى مسودة
                  </Button>
                  {can('ai.generate') && (
                    <Button disabled={busy === n.id} onClick={() => toDraft(n, true)}>
                      <Sparkles size={20} /> {busy === n.id ? '…' : 'صياغة ثم تحويل'}
                    </Button>
                  )}
                </>
              ) : null}
            </div>
          </div>
        ))}
        {news.length === 0 && <p className="muted">لا أخبار بعد. أضِف خلاصة RSS من الإعدادات ثم حدّث.</p>}
      </div>
    </div>
  );
}

function stripHtml(s: string) {
  return (s || '').replace(/<[^>]+>/g, '').slice(0, 220);
}
