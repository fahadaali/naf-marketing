import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import { PlatformIcons, platformsOf } from '../platforms';
import { api } from '../api';
import { Button } from '../naf/ui/button';
import { Input } from '../naf/ui/input';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';

// بحث نصي كامل عبر المحتوى وخلاصة الأخبار (FTS5)
export default function Search() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const [q, setQ] = useState(sp.get('q') || '');
  const [posts, setPosts] = useState<any[]>([]);
  const [news, setNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = sp.get('q') || '';
    setQ(query);
    if (!query) return;
    setLoading(true);
    api.get(`/search?q=${encodeURIComponent(query)}`)
      .then((d) => { setPosts(d.posts || []); setNews(d.news || []); })
      .finally(() => setLoading(false));
  }, [sp]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSp({ q });
  }

  return (
    <div>
      <PageHeader title="البحث" description="بحث نصي كامل عبر كل المحتوى وخلاصة الأخبار" className="mb-6" />

      <form className="row" onSubmit={submit} style={{ marginBottom: 'var(--space-5)', maxWidth: 'calc(var(--spacing) * 120)' }}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب كلمات البحث…" />
        <Button><SearchIcon size={20} /> بحث</Button>
      </form>

      {loading && <p className="muted">جارٍ البحث…</p>}

      {!loading && sp.get('q') && (
        <div className="layout-grid cols-2">
          <Card className="p-6">
            <h3 style={{ marginTop: 0 }}>المحتوى ({posts.length})</h3>
            {posts.map((p) => (
              <button type="button" key={p.id} className="row-link" style={{ padding: 'var(--space-2) 0', borderBottom: '1px solid var(--border)' }} onClick={() => navigate(`/editor/${p.id}`)}>
                <PlatformIcons platforms={platformsOf(p)} className="platforms-above" />
                <div style={{ fontWeight: 600 }}>{p.title}</div>
                <div className="muted" style={{ fontSize: 'var(--text-xs)' }} dangerouslySetInnerHTML={{ __html: p.snippet }} />
              </button>
            ))}
            {posts.length === 0 && <p className="muted">لا نتائج مطابقة لبحثك. جرّب كلمات أخرى.</p>}
          </Card>
          <Card className="p-6">
            <h3 style={{ marginTop: 0 }}>الأخبار ({news.length})</h3>
            {news.map((n) => (
              <div key={n.id} style={{ padding: 'var(--space-2) 0', borderBottom: '1px solid var(--border)' }}>
                <a href={n.link} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>{n.title}</a>
                <div className="muted" style={{ fontSize: 'var(--text-xs)' }} dangerouslySetInnerHTML={{ __html: n.snippet }} />
              </div>
            ))}
            {news.length === 0 && <p className="muted">لا نتائج مطابقة لبحثك. جرّب كلمات أخرى.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
