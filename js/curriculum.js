/* Study 365 v15 · 커리큘럼 로더 & 코스 접근자
 * curriculum/{kids,work}-{ja,zh,en}.json 6개 파일을 불러오고
 * course → level → unit → lesson → item 구조를 다루는 읽기 전용 API를 제공합니다.
 * 브라우저에서는 window.S365Curriculum, Node 테스트에서는 module.exports 로 씁니다. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.S365Curriculum = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var COURSES = ['kids', 'work'];
  var LANGS = ['ja', 'zh', 'en'];
  var FILES = {};
  COURSES.forEach(function (c) {
    FILES[c] = {};
    LANGS.forEach(function (l) { FILES[c][l] = 'curriculum/' + c + '-' + l + '.json'; });
  });
  var LEVEL_RANGE = { kids: 3, work: 5 };

  var DATA = null;       // { 'kids:ja': fileData, ... }
  var loadPromise = null;

  function key(course, lang) { return course + ':' + lang; }

  function loadOne(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('커리큘럼을 불러오지 못했어요 (' + url + ' · HTTP ' + res.status + ')');
      return res.json();
    });
  }

  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (loadPromise) return loadPromise;
    if (typeof fetch !== 'function') return Promise.reject(new Error('fetch unavailable'));
    var jobs = [];
    COURSES.forEach(function (c) {
      LANGS.forEach(function (l) {
        jobs.push(loadOne(FILES[c][l]).then(function (json) {
          return { c: c, l: l, json: json };
        }));
      });
    });
    loadPromise = Promise.all(jobs).then(function (list) {
      var map = {};
      list.forEach(function (x) { map[key(x.c, x.l)] = x.json; });
      DATA = map;
      return DATA;
    }).catch(function (err) {
      loadPromise = null;
      throw err;
    });
    return loadPromise;
  }

  /** 테스트/오프라인용: 이미 읽어 둔 6개 JSON을 직접 넣습니다. */
  function setData(map) { DATA = map; loadPromise = null; return DATA; }
  function isLoaded() { return !!DATA; }

  function course(c, l) {
    var d = DATA && DATA[key(c, l)];
    return d || null;
  }
  function levels(c, l) {
    var d = course(c, l);
    return (d && Array.isArray(d.levels)) ? d.levels : [];
  }
  function levelCount(c, l) { return LEVEL_RANGE[c] || levels(c, l).length; }
  function clampLevel(c, l, lv) {
    var n = parseInt(lv, 10);
    var max = Math.max(1, levels(c, l).length || LEVEL_RANGE[c] || 1);
    if (!(n >= 1)) n = 1;
    return Math.max(1, Math.min(max, n));
  }
  function level(c, l, lv) {
    var list = levels(c, l);
    if (!list.length) return null;
    var n = clampLevel(c, l, lv);
    var hit = null;
    for (var i = 0; i < list.length; i++) if (Number(list[i].level) === n) hit = list[i];
    return hit || list[Math.min(list.length - 1, n - 1)];
  }
  function unitById(c, l, id) {
    var list = levels(c, l);
    for (var i = 0; i < list.length; i++) {
      var us = list[i].units || [];
      for (var j = 0; j < us.length; j++) if (us[j].id === id) return { level: list[i], unit: us[j], unitIndex: j };
    }
    return null;
  }

  return {
    FILES: FILES,
    LEVEL_RANGE: LEVEL_RANGE,
    load: load,
    setData: setData,
    isLoaded: isLoaded,
    course: course,
    levels: levels,
    levelCount: levelCount,
    clampLevel: clampLevel,
    level: level,
    unitById: unitById,
  };
});
