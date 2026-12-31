import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { mapChapter, mapChapterIn, mapChapters } from '../data/mapChapters.js';

// Links from the rest of the app to the Bible Map. Each one shows nothing when the map doesn't cover that part of the Bible.

// Small "On the map" chip for a chapter, or for a range of chapters (opens at the first one on the map).
export function MapChip({ bookId, ch, end = ch, year = false }) {
  const c = end === ch ? mapChapter(bookId, ch) : mapChapterIn(bookId, ch, end);
  if (!c) return null;
  return (
    <Link className="chip map-chip" to={`/map?b=${bookId}&c=${c.ch}`}>
      <Icon k="map" size={14} />See on map{year && ` · ${c.sure ? 'c. ' : ''}${c.year} BC`}
    </Link>
  );
}

// Card on a book's page.
export function MapBookLink({ book }) {
  const l = mapChapters(book.id);
  if (l.length < 1 || book.id === 'psalms') return null;
  const all = l.length === book.chapters;
  return (
    <Link to={`/map?b=${book.id}&c=${l[0].ch}`} className="dp-booklink">
      <b>{book.name} on the map</b>
      <span>{all ? (l.length === 1 ? 'See the kingdoms and borders of its day' : 'Move through it chapter by chapter and watch the kingdoms change')
        : `Move through chapters ${l[0].ch}–${l[l.length - 1].ch} and watch the kingdoms change`} ›</span>
    </Link>
  );
}

// Link for a period of history.
const ERA_YEAR = { divided: 930, exile: 586, return: 538 };
export function MapEraLink({ eraId }) {
  const y = ERA_YEAR[eraId];
  return y ? <Link className="chip map-chip" to={`/map?y=${y}`}><Icon k="map" size={14} />See on map</Link> : null;
}
