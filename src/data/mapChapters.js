// Where and when each chapter sits on the Bible Map (/map, "Books" mode), for books set between 930 and 530 BC.
// Rows: [first chapter, last chapter, year BC, place, how sure, note, [from, to]]
//   place     — a place name from src/map/history.json
//   how sure  — '' the year is well established · 'a' an estimate · 'g' the chapter isn't dated, so the map
//               shows the period it belongs to · 'd' debated (the note says why)
//   [from, to] — only when the chapter covers a stretch of years; the map opens at the main event
// The year is when the chapter is set (or, for a prophet, spoken), not when the book was written.
const ROWS = {
  '1kings': [
    [12, 12, 930, 'Shechem', ''], [13, 13, 928, 'Bethel', 'a'],
    [14, 14, 925, 'Jerusalem', '', 'The map shows Shishak’s raid on Jerusalem.', [930, 910]],
    [15, 15, 895, 'Damascus', 'a', 'The map shows Asa paying Aram to attack Israel.', [913, 886]],
    [16, 16, 880, 'Samaria', 'a', 'The map shows Omri founding Samaria.', [886, 874]],
    [17, 17, 863, 'Zarephath', 'a'], [18, 18, 860, 'Mount Carmel', 'a'],
    [19, 19, 859, 'Jezreel', 'a', 'Elijah flees from Jezreel to Horeb. The traditional route is shown.'],
    [20, 20, 857, 'Samaria', 'a'], [21, 21, 855, 'Jezreel', 'a'], [22, 22, 853, 'Ramoth-gilead', ''],
  ],
  '2kings': [
    [1, 1, 852, 'Samaria', ''], [2, 2, 851, 'Jericho', 'a'], [3, 3, 850, 'Kir-hareseth', 'a'], [4, 4, 850, 'Samaria', 'g'],
    [5, 5, 849, 'Samaria', 'a'], [6, 6, 848, 'Samaria', 'a'], [7, 7, 847, 'Samaria', 'a'],
    [8, 8, 842, 'Damascus', 'a', 'The map shows Hazael taking the throne in Damascus.', [848, 841]],
    [9, 9, 841, 'Jezreel', ''], [10, 10, 841, 'Samaria', '', '', [841, 814]], [11, 11, 835, 'Jerusalem', '', '', [841, 835]],
    [12, 12, 812, 'Jerusalem', 'a', 'The map shows the temple repairs.', [835, 796]],
    [13, 13, 797, 'Samaria', 'a', 'The map shows the death of Elisha.', [814, 782]],
    [14, 14, 790, 'Jerusalem', 'a', 'The map shows Israel breaking Jerusalem’s wall.', [796, 753]],
    [15, 15, 733, 'Hazor', '', 'This chapter runs through seven kings. The map shows Assyria taking Galilee and Gilead.', [792, 732]],
    [16, 16, 735, 'Jerusalem', '', '', [735, 715]], [17, 17, 722, 'Samaria', '', '', [732, 720]],
    [18, 18, 701, 'Lachish', '', '', [715, 701]], [19, 19, 701, 'Jerusalem', '', '', [701, 681]],
    [20, 20, 703, 'Jerusalem', 'a', 'These events probably came just before the siege in chapters 18–19.'],
    [21, 21, 686, 'Jerusalem', '', 'The map shows Manasseh beginning to rule alone.', [697, 640]],
    [22, 22, 622, 'Jerusalem', ''], [23, 23, 609, 'Megiddo', '', 'The map shows Josiah’s death. His reforms began in 622 BC.', [622, 598]],
    [24, 24, 597, 'Jerusalem', '', '', [605, 597]], [25, 25, 586, 'Jerusalem', '', '', [588, 561]],
  ],
  '2chronicles': [
    [10, 10, 930, 'Shechem', ''], [11, 11, 930, 'Jerusalem', ''], [12, 12, 925, 'Jerusalem', '', '', [925, 913]],
    [13, 13, 912, 'Bethel', 'a'], [14, 14, 900, 'Lachish', 'a', 'Zerah the Cushite is met at Mareshah, close to Lachish.'],
    [15, 15, 896, 'Jerusalem', 'a'], [16, 16, 895, 'Damascus', 'a', '', [895, 870]], [17, 17, 867, 'Jerusalem', 'a'],
    [18, 18, 853, 'Ramoth-gilead', ''], [19, 19, 852, 'Jerusalem', 'a'], [20, 20, 850, 'Tekoa', 'a'],
    [21, 21, 848, 'Jerusalem', 'a', '', [848, 841]], [22, 22, 841, 'Jezreel', ''], [23, 23, 835, 'Jerusalem', ''],
    [24, 24, 812, 'Jerusalem', 'a', '', [835, 796]], [25, 25, 790, 'Jerusalem', 'a', '', [796, 767]],
    [26, 26, 760, 'Jerusalem', 'a', '', [792, 740]], [27, 27, 740, 'Jerusalem', '', '', [750, 735]], [28, 28, 735, 'Jerusalem', '', '', [735, 715]],
    [29, 31, 715, 'Jerusalem', 'a'], [32, 32, 701, 'Lachish', '', '', [701, 686]],
    [33, 33, 648, 'Babylon', 'a', 'The map shows Manasseh taken to Babylon.', [697, 640]],
    [34, 34, 622, 'Jerusalem', '', '', [632, 622]], [35, 35, 609, 'Megiddo', '', '', [622, 609]], [36, 36, 586, 'Jerusalem', '', '', [609, 538]],
  ],
  ezra: [
    [1, 1, 538, 'Babylon', ''], [2, 2, 538, 'Jerusalem', ''], [3, 3, 536, 'Jerusalem', 'a'],
    [4, 4, 535, 'Jerusalem', 'a', 'Verses 6–23 look ahead to opposition under later Persian kings.'],
  ],
  isaiah: [
    [1, 1, 701, 'Jerusalem', 'd', 'An opening overview of Isaiah’s message. Many connect the ruined land in verses 7–9 with Sennacherib’s invasion.'],
    [2, 5, 740, 'Jerusalem', 'g'], [6, 6, 740, 'Jerusalem', ''], [7, 7, 735, 'Jerusalem', ''], [8, 8, 734, 'Damascus', 'a'],
    [9, 9, 733, 'Hazor', 'a', 'The land of Zebulun and Naphtali, humbled in verse 1, is the Galilee that Assyria took.'],
    [10, 10, 717, 'Carchemish', 'a', 'Verse 9 mentions the fall of Carchemish, which was in 717 BC.'], [11, 12, 715, 'Jerusalem', 'g'],
    [13, 13, 715, 'Babylon', 'g', 'An oracle about Babylon’s fall, which came in 539 BC.'], [14, 14, 715, 'Babylon', 'a', 'Verse 28 dates part of this chapter to the year King Ahaz died.'],
    [15, 16, 715, 'Dibon', 'g'], [17, 17, 734, 'Damascus', 'a'], [18, 18, 714, 'Thebes', 'a'], [19, 19, 711, 'Memphis', 'g'], [20, 20, 711, 'Ashdod', ''],
    [21, 21, 710, 'Babylon', 'g'], [22, 22, 701, 'Jerusalem', 'a'], [23, 23, 701, 'Tyre', 'g'], [24, 27, 705, 'Jerusalem', 'g', 'This vision reaches beyond any one moment in history.'],
    [28, 28, 725, 'Samaria', 'a', 'It opens with a warning to Samaria, so before the city fell.'], [29, 31, 703, 'Jerusalem', 'a'], [32, 33, 702, 'Jerusalem', 'g'],
    [34, 34, 701, 'Bozrah', 'g'], [35, 35, 701, 'Jerusalem', 'g'], [36, 36, 701, 'Lachish', ''], [37, 37, 701, 'Jerusalem', ''],
    [38, 39, 703, 'Jerusalem', 'a', 'These events probably came just before the siege in chapters 36–37.'],
    [40, 43, 545, 'Babylon', 'd', 'Addressed to the exiles in Babylon. Whether Isaiah foresaw their day or a later writer lived in it is debated.'],
    [44, 48, 539, 'Babylon', 'd', 'These chapters speak of Cyrus and Babylon’s fall. Whether Isaiah foresaw them or a later writer lived through them is debated.'],
    [49, 55, 539, 'Babylon', 'd', 'Addressed to the exiles in Babylon. When it was written is debated.'],
    [56, 66, 536, 'Jerusalem', 'd', 'Pictures life in the land after the exile. When it was written is debated.'],
  ],
  jeremiah: [
    [1, 1, 627, 'Anathoth', ''], [2, 6, 625, 'Jerusalem', 'g'], [7, 7, 608, 'Jerusalem', 'a'], [8, 10, 608, 'Jerusalem', 'g'], [11, 11, 621, 'Anathoth', 'g'],
    [12, 12, 605, 'Anathoth', 'g'], [13, 13, 597, 'Jerusalem', 'a'], [14, 19, 605, 'Jerusalem', 'g'], [20, 20, 605, 'Jerusalem', 'a'], [21, 21, 588, 'Jerusalem', ''],
    [22, 22, 598, 'Jerusalem', 'a', '', [609, 597]], [23, 23, 597, 'Jerusalem', 'g'], [24, 24, 597, 'Jerusalem', ''], [25, 25, 605, 'Jerusalem', ''], [26, 26, 608, 'Jerusalem', 'a'],
    [27, 28, 594, 'Jerusalem', 'a'], [29, 29, 596, 'Babylon', 'a', 'Jeremiah’s letter to the exiles in Babylon.'], [30, 31, 587, 'Jerusalem', 'g'], [32, 33, 587, 'Jerusalem', ''],
    [34, 34, 588, 'Lachish', ''], [35, 35, 599, 'Jerusalem', 'a'], [36, 36, 604, 'Jerusalem', '', '', [605, 604]], [37, 37, 588, 'Jerusalem', ''], [38, 38, 587, 'Jerusalem', ''],
    [39, 39, 586, 'Jerusalem', ''], [40, 42, 586, 'Mizpah', ''], [43, 43, 586, 'Tahpanhes', 'a'], [44, 44, 585, 'Memphis', 'a'], [45, 45, 605, 'Jerusalem', ''],
    [46, 46, 605, 'Carchemish', ''], [47, 47, 609, 'Gaza', 'a'], [48, 48, 600, 'Dibon', 'g'], [49, 49, 598, 'Rabbah', 'g'],
    [50, 51, 594, 'Babylon', '', 'An oracle about Babylon’s fall, sent there in 594 BC (51:59). It came in 539 BC.'], [52, 52, 586, 'Jerusalem', '', '', [597, 561]],
  ],
  lamentations: [[1, 5, 586, 'Jerusalem', 'a']],
  ezekiel: [
    [1, 3, 593, 'Nippur', ''], [4, 7, 592, 'Nippur', 'g', 'Ezekiel is in Babylonia, acting out what will happen to Jerusalem.'],
    [8, 11, 592, 'Jerusalem', '', 'Ezekiel is in Babylonia, but sees Jerusalem in a vision.'], [12, 19, 591, 'Nippur', 'g'], [20, 20, 591, 'Nippur', ''], [21, 23, 590, 'Nippur', 'g'],
    [24, 24, 588, 'Jerusalem', '', 'Dated to the day the siege of Jerusalem began.'], [25, 25, 586, 'Rabbah', 'a'], [26, 28, 586, 'Tyre', 'a'],
    [29, 29, 587, 'Memphis', '', 'Verses 17–20 were added in 571 BC, after the siege of Tyre.'], [30, 31, 587, 'Memphis', ''], [32, 32, 585, 'Memphis', ''],
    [33, 33, 585, 'Nippur', '', 'News of Jerusalem’s fall reaches the exiles.'], [34, 39, 585, 'Nippur', 'g'], [40, 48, 573, 'Jerusalem', '', 'Ezekiel is in Babylonia, but sees a new temple in a vision.'],
  ],
  daniel: [
    [1, 1, 605, 'Babylon', ''], [2, 2, 603, 'Babylon', ''], [3, 3, 595, 'Babylon', 'g'], [4, 4, 570, 'Babylon', 'g'], [5, 5, 539, 'Babylon', ''], [6, 6, 538, 'Babylon', 'a'],
    [7, 7, 552, 'Babylon', 'a', 'The vision looks ahead to four kingdoms.'], [8, 8, 550, 'Susa', 'a', 'Daniel sees himself in Susa. The vision looks ahead to Persia and Greece.'],
    [9, 9, 538, 'Babylon', ''], [10, 10, 536, 'Babylon', ''], [11, 12, 536, 'Babylon', '', 'The vision looks ahead to Persia, Greece and beyond.'],
  ],
  hosea: [[1, 1, 755, 'Samaria', 'a'], [2, 3, 752, 'Samaria', 'g'], [4, 4, 750, 'Samaria', 'g'], [5, 7, 735, 'Samaria', 'g'], [8, 8, 732, 'Samaria', 'g'], [9, 13, 728, 'Samaria', 'g'], [14, 14, 725, 'Samaria', 'g']],
  amos: [[1, 2, 760, 'Tekoa', 'a'], [3, 6, 760, 'Samaria', 'a'], [7, 9, 760, 'Bethel', 'a']],
  obadiah: [[1, 1, 586, 'Bozrah', 'd', 'Usually placed just after Jerusalem fell. Some date it to about 845 BC.']],
  jonah: [
    [1, 2, 760, 'Joppa', 'a', 'The book gives no date. This follows Jonah’s mention under Jeroboam II (2 Kings 14:25).'],
    [3, 4, 759, 'Nineveh', 'a', 'The book gives no date. This follows Jonah’s mention under Jeroboam II (2 Kings 14:25).'],
  ],
  micah: [[1, 1, 735, 'Samaria', 'a'], [2, 2, 715, 'Jerusalem', 'g'], [3, 3, 714, 'Jerusalem', 'a', 'Jeremiah 26:18 places this warning in Hezekiah’s reign.'], [4, 5, 701, 'Jerusalem', 'g'], [6, 7, 700, 'Jerusalem', 'g']],
  nahum: [[1, 3, 650, 'Nineveh', 'a', 'Spoken after Thebes fell (663 BC) and before Nineveh did (612 BC).']],
  habakkuk: [[1, 3, 607, 'Jerusalem', 'a']],
  zephaniah: [[1, 3, 630, 'Jerusalem', 'a']],
  psalms: [[137, 137, 580, 'Babylon', 'g']],
};

const BY_BOOK = Object.fromEntries(Object.entries(ROWS).map(([id, rows]) => {
  const list = rows.flatMap(([a, b, year, place, sure, note, span]) => {
    const out = [];
    for (let ch = a; ch <= b; ch++) out.push({ ch, year, place, sure, note: note || '', span: span || null });
    return out;
  });
  return [id, list];
}));

// Books offered in the map's book list, in Bible order (Psalm 137 is only reached from its own page).
export const MAP_BOOKS = Object.keys(ROWS).filter((id) => id !== 'psalms');
export const mapChapters = (bookId) => BY_BOOK[bookId] || [];
export const mapChapter = (bookId, ch) => mapChapters(bookId).find((c) => c.ch === ch) || null;
// First chapter on the map within a range (a book section), or null.
export const mapChapterIn = (bookId, start, end) => mapChapters(bookId).find((c) => c.ch >= start && c.ch <= end) || null;
