import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, formatRiyadh } from '../api';
import StatusBadge from '../components/StatusBadge';
import { PlatformIcons, platformsOf } from '../platforms';
import { CircleAlert } from 'lucide-react';
import { Alert } from '../naf/ui/alert';
import { Button } from '../naf/ui/button';
import { PageHeader } from '../naf/ui/page-header';
import { Card } from '../naf/ui/card';

// طابور الاعتماد — المنشورات بانتظار مراجعة/اعتماد.
export default function Queue() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<any[]>([]);
  /* الفشل يُقال ولا يُبتلع: طابورٌ لم يصل يبدو طابوراً فارغاً بالضبط،
     فيقرأ المراجع «لا شيء بانتظاري» وعنده ما ينتظره. */
  const [err, setErr] = useState('');

  function load() {
    setErr('');
    api.get('/posts/queue')
      .then((d) => setPosts(d.posts))
      .catch((e: any) => setErr(e.message));
  }
  useEffect(load, []);

  return (
    <div>
      <PageHeader title="طابور الاعتماد" description="المحتوى المنتظر للمراجعة أو الاعتماد النهائي" className="mb-6" />

      {err && (
        <Alert variant="destructive" style={{ marginBottom: 'var(--space-3)' }}>
          <CircleAlert size={20} aria-hidden="true" />
          <div>
            <div>{err}</div>
            <Button variant="outline" style={{ marginTop: 'var(--space-2)' }} onClick={load}>إعادة المحاولة</Button>
          </div>
        </Alert>
      )}

      <Card className="p-6">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>العنوان</th>
                <th>الكاتب</th>
                <th>المرحلة</th>
                <th>منذ</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id}>
                  <td>
                    <PlatformIcons platforms={platformsOf(p)} className="platforms-above" />
                    {p.title}
                  </td>
                  <td>{p.author_name}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td className="muted">{formatRiyadh(p.updated_at)}</td>
                  <td><Button onClick={() => navigate(`/editor/${p.id}`)}>مراجعة</Button></td>
                </tr>
              ))}
              {posts.length === 0 && !err && (
                <tr><td colSpan={5} className="muted" style={{ textAlign: 'center' }}>لا محتوى بانتظار الاعتماد. الطابور فارغ.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
