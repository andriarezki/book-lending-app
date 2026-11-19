import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, type Journal } from '../lib/api';

const isDirectPdf = (u: string | null) => !!u && /\.pdf(\?|#|$)/i.test(new URL(u).pathname + new URL(u).search);

function Result({ j }: { j: Journal }) {
  const link = j.pdfUrl ?? j.landingUrl;
  return (
    <div className="card">
      <b>{j.title}</b>
      <p className="muted">
        {j.authors.join(', ') || 'Unknown authors'}
        {j.year ? ` · ${j.year}` : ''}
        {j.source ? ` · ${j.source}` : ''}
      </p>
      {link && (
        <a className="primary linkbtn" href={link} target="_blank" rel="noopener noreferrer">
          {isDirectPdf(j.pdfUrl) ? '⬇ Download PDF' : 'Open full text'}
        </a>
      )}
    </div>
  );
}

export default function Journals() {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const results = useQuery({ queryKey: ['journals', q], queryFn: () => api.journals(q), enabled: q.length >= 2, retry: false });

  function submit(e: FormEvent) {
    e.preventDefault();
    setQ(input.trim());
  }
  return (
    <section>
      <h1>Free online journals</h1>
      <p className="muted">Search open-access articles from thousands of publishers. Every result is free to read, and many can be downloaded as PDF directly.</p>
      <form className="filters" onSubmit={submit}>
        <input className="search" value={input} placeholder="e.g. soil carbon, machine learning, nutrition…" onChange={(e) => setInput(e.target.value)} />
        <button className="primary">Search</button>
      </form>
      {results.isFetching && <p className="muted">Searching…</p>}
      {results.error && <p className="error">{(results.error as Error).message}</p>}
      {results.data?.length === 0 && <p className="muted">No open-access articles found. Try other keywords.</p>}
      <div className="grid2">{results.data?.map((j) => <Result key={j.id} j={j} />)}</div>
    </section>
  );
}
