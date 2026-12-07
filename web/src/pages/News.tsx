import { isolate, formatCount, COUNT_FORMS } from '../lib/format';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Sparkles, FilePlusCorner } from 'lucide-react';
import { api, formatRiyadh } from '../api';
import { useAuth } from '../auth';
import { Button } from '../naf/ui/button';
import { Badge } from '../naf/ui/badge';
import { FieldMessage } from '../naf/ui/field';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';
import { useNotice } from '../naf/ui/notice';

// خلاصة الأخبار — عرض العناصر المجلوبة مع «تحويل إلى مسودة» وخيار الصياغة عبر Claude.
export default function News() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [news, setNews] = useState<any[]>([]);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const notice = useNotice(); // نجاح الفعل وخطؤه رسالةٌ عابرة — naf-notice، naf-terms §٤

  function load() {
    api.get('/rss/news').then((d) => setNews(d.news));
  }
  useEffect(load, []);

  async function refresh() {
    setMsg('جارٍ التحديث…');
    try {
      const d = await api.post('/rss/refresh');
      setMsg('');
      const failed = (d.feeds || []).filter((f: any) => f.error);
      if (failed.length) {
        notice.show(`أُضيف ${formatCount(d.added, COUNT_FORMS.news)}. خلاصات تعذّر جلبها: ${isolate(failed.length)} — ${failed.map((f: any) => f.error).join(' | ')}`, 'error');
      } else if (d.added === 0) {
        notice.show('لا أخبار جديدة — كل العناصر مجلوبة مسبقاً.', 'success');
      } else {
        notice.show(`تم الجلب — الأخبار الجديدة: ${isolate(d.added)}`, 'success');
      }
      load();
    } catch (e: any) {
      setMsg('');
      notice.show(e.message, 'error');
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
      notice.show(e.message, 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <div>
      <PageHeader
        title="خلاصة الأخبار"
        description="أخبار من خلاصات RSS المعتمدة"
        actions={
          <>
            {notice.view}
            {msg && <FieldMessage tone="success">{msg}</FieldMessage>}
            {can('settings.manage') && <Button variant="outline" onClick={refresh}><RefreshCw size={20} /> تحديث الآن</Button>}
          </>
        }
        className="mb-4"
      />

      <div className="layout-grid cols-2">
        {news.map((n) => (
          <Card className="p-6" key={n.id}>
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
                    <FilePlusCorner size={20} /> تحويل إلى مسودة
                  </Button>
                  {can('ai.generate') && (
                    <Button disabled={busy === n.id} onClick={() => toDraft(n, true)}>
                      <Sparkles size={20} /> {busy === n.id ? '…' : 'صياغة ثم تحويل'}
                    </Button>
                  )}
                </>
              ) : null}
            </div>
          </Card>
        ))}
        {news.length === 0 && <p className="muted">لا أخبار بعد. أضِف خلاصة RSS من الإعدادات ثم حدّث.</p>}
      </div>
    </div>
  );
}

function stripHtml(s: string) {
  return (s || '').replace(/<[^>]+>/g, '').slice(0, 220);
}
