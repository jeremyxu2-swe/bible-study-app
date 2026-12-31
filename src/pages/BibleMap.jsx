import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getBook, chapterAtLevel } from '../data/index.js';
import { bibleRefTo } from '../utils/bibleRef.js';
import { LEVELS, setLevel, useLevel } from '../store/prefs.js';
import { pageZoom } from '../utils/zoom.js';
import '../map/map.css';

// Bible Summaries › Bible Map: kingdoms, borders and journeys from 930 to 530 BC.
// The year or the chapter lives in the address: /map?y=586 or /map?b=2kings&c=17.
// The map code and its data (about 700 KB) load only when this page opens.
const toQuery = (s) => (s.b ? `b=${s.b}&c=${s.c}` : `y=${s.y}`);
function fromQuery(params) {
  const b = params.get('b'), c = parseInt(params.get('c'), 10), y = parseInt(params.get('y'), 10);
  if (b && c) return { b, c };
  return y >= 530 && y <= 930 ? { y } : {};
}

export default function BibleMap() {
  const page = useRef(null), root = useRef(null), map = useRef(null), last = useRef('');
  const nav = useNavigate();
  const [params] = useSearchParams();
  const level = useLevel();
  const levelRef = useRef(level);
  levelRef.current = level;
  const [state, setState] = useState('loading');

  // The page fills the screen below the phone's top bar.
  useEffect(() => {
    const fit = () => {
      const el = page.current;
      if (el) el.style.setProperty('--bm-off', `${Math.round((el.getBoundingClientRect().top + window.scrollY) / pageZoom())}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    let gone = false, timer = 0;
    Promise.all([import('../map/engine.js'), import('../map/geo.json'), import('../map/history.json'), import('../map/relief.jpg')])
      .then(([engine, geo, history, relief]) => {
        if (gone) return;
        last.current = params.toString();
        map.current = engine.mountMap(root.current, {
          geo: geo.default, history: history.default, relief: relief.default,
          start: fromQuery(params),
          getBook,
          getChapter: (id, n) => chapterAtLevel(id, n, levelRef.current).text,
          chapterLink: (name, n) => bibleRefTo(`${name} ${n}`),
          levels: LEVELS, getLevel: () => levelRef.current, setLevel,
          onState: (s) => {
            clearTimeout(timer);
            timer = setTimeout(() => {
              const q = toQuery(s);
              if (gone || q === last.current) return;
              last.current = q;
              nav(`/map?${q}`, { replace: true });
            }, 300);
          },
        });
        setState('ready');
      })
      .catch((e) => { console.error(e); if (!gone) setState('error'); });
    return () => { gone = true; clearTimeout(timer); map.current?.destroy(); map.current = null; };
  }, []);

  // A link to another year or chapter while the map is already open.
  useEffect(() => {
    const q = params.toString();
    if (!map.current || q === last.current) return;
    last.current = q;
    map.current.open(fromQuery(params));
  }, [params]);

  useEffect(() => { map.current?.levelChanged(); }, [level]);

  return (
    <main className="bm-page" ref={page}>
      <h1 className="sr-only">Bible Map</h1>
      <div className="bmap" ref={root} />
      {state !== 'ready' && (
        <div className="bm-wait" role="status">{state === 'loading' ? 'Loading the map…' : 'The map didn’t load. Check your connection and open this page again.'}</div>
      )}
    </main>
  );
}
