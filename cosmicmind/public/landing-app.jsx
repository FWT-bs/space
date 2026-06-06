// ── App — routes between the home page and the lens views ──────
// Routing is hash-based so the Galaxy app (a separate page) can deep-link
// straight into a lens view, e.g. /#constellations.
const LENS_PAGES = ['home', 'constellations', 'evolution', 'notebook'];
function pageFromHash() {
  const h = (window.location.hash || '').replace(/^#\/?/, '');
  return LENS_PAGES.includes(h) ? h : 'home';
}

function Home() {
  return (
    <>
      <Hero />
      <Capabilities />
    </>
  );
}

function App() {
  const [page, setPage] = React.useState(pageFromHash);

  // keep state in sync with the URL hash (deep-links, back/forward)
  React.useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // reset scroll on route change
  React.useEffect(() => { window.scrollTo({ top: 0 }); }, [page]);

  const navigate = (key) => {
    if (key === 'galaxy') { window.location.href = '/app.html'; return; }
    setPage(key);
    if (key === 'home') {
      // drop the hash without reloading
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (window.location.hash.slice(1) !== key) {
      window.location.hash = key;
    }
  };

  let view;
  if (page === 'constellations') view = <ConstellationsPage />;
  else if (page === 'evolution') view = <EvolutionPage />;
  else if (page === 'notebook') view = <NotebookPage />;
  else view = <Home />;

  return (
    <main className="bg-black text-white min-h-screen lens-scroll">
      <Navbar page={page} onNavigate={navigate} />
      {view}
    </main>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
