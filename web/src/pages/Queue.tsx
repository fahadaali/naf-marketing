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
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../naf/ui/table';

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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>العنوان</TableHead>
                <TableHead>الكاتب</TableHead>
                <TableHead>المرحلة</TableHead>
                <TableHead>منذ</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <PlatformIcons platforms={platformsOf(p)} className="platforms-above" />
                    {p.title}
                  </TableCell>
                  <TableCell>{p.author_name}</TableCell>
                  <TableCell><StatusBadge status={p.status} /></TableCell>
                  <TableCell className="muted">{formatRiyadh(p.updated_at)}</TableCell>
                  <TableCell><Button onClick={() => navigate(`/editor/${p.id}`)}>مراجعة</Button></TableCell>
                </TableRow>
              ))}
              {posts.length === 0 && !err && (
                <TableRow><TableCell colSpan={5} className="muted" style={{ textAlign: 'center' }}>لا محتوى بانتظار الاعتماد. الطابور فارغ.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
