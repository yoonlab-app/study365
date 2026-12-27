/* =============================================================================
   ☁️ 기기 간 클라우드 동기화 · 세 앱(Hands · AI 커리어 스튜디오 · Study 365) 공통 클라이언트
   Cloudflare Worker(yoonlab-oauth) + D1(yoonlab-hands-db) 의 /api/sync/* 를 씁니다.

   구분값은 언제나 "구글 계정 이메일"이고, 그 이메일은 서버가 구글 액세스 토큰으로
   직접 확인합니다. 앱은 토큰만 넘기면 되고, 이메일을 보내지 않습니다.

   사용법
     const sync = CloudSync.create({
       app: 'hands',                         // 앱 이름(소문자)
       keys: ['hands_ai_assistant_v1', ...],  // 동기화할 localStorage 키
       getToken: async () => accessToken,     // 구글 액세스 토큰(만료 전 것)
       deviceLabel: '아이폰',
       onApplied: () => location.reload(),    // 원격 값을 이 기기에 내려받은 직후
     });
     await sync.boot();       // 앱을 열 때 한 번
     sync.pushNow();          // (선택) 저장 직후 바로 밀어 올리기 · 보통은 자동
   저장은 자동입니다. keys 에 들어 있는 localStorage 키가 바뀌면 debounce 후 push 합니다.
   ============================================================================= */
(function (global) {
  'use strict';

  var DEFAULT_WORKER = 'https://yoonlab-oauth.kaiserjinta.workers.dev';
  var VERSION = '1.0.0';
  var MAX_PAYLOAD_BYTES = 900000;

  var instances = [];

  function utf8Bytes(text) {
    var bytes = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) bytes += 1;
      else if (c < 0x800) bytes += 2;
      else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i += 1; }
      else bytes += 3;
    }
    return bytes;
  }

  function fnvHash(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8) + '-' + text.length;
  }

  function guessDeviceLabel() {
    try {
      var ua = String((global.navigator && global.navigator.userAgent) || '');
      if (/iPhone/i.test(ua)) return '아이폰';
      if (/iPad/i.test(ua)) return '아이패드';
      if (/Android/i.test(ua)) return '안드로이드';
      if (/Macintosh/i.test(ua)) return '맥';
      if (/Windows/i.test(ua)) return 'PC';
      return '웹';
    } catch (e) {
      return '웹';
    }
  }

  function randomId() {
    try {
      var bytes = new Uint8Array(6);
      (global.crypto || {}).getRandomValues && global.crypto.getRandomValues(bytes);
      var out = '';
      for (var i = 0; i < bytes.length; i++) out += ('0' + bytes[i].toString(16)).slice(-2);
      if (out && out !== '000000000000') return out;
    } catch (e) {}
    return String(Date.now().toString(36)) + Math.random().toString(36).slice(2, 8);
  }

  // 저장소 후킹은 한 번만. 어떤 앱이 저장해도 그 앱 인스턴스에만 알린다.
  var storagePatched = false;
  function patchStorage() {
    if (storagePatched) return;
    storagePatched = true;
    try {
      var proto = global.Storage && global.Storage.prototype;
      if (!proto || proto.__cloudSyncPatched) return;
      var original = proto.setItem;
      proto.setItem = function (key, value) {
        original.call(this, key, value);
        try {
          if (this === global.localStorage) {
            for (var i = 0; i < instances.length; i++) instances[i].__onStorageSet(String(key));
          }
        } catch (e) {}
      };
      proto.__cloudSyncPatched = true;
    } catch (e) {}
  }

  function create(options) {
    var opts = options || {};
    var app = String(opts.app || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{0,39}$/.test(app)) throw new Error('CloudSync: app 이름이 필요합니다.');
    var worker = String(opts.worker || DEFAULT_WORKER).replace(/\/+$/, '');
    var metaKey = opts.metaKey || ('_cloud_sync_meta_' + app);
    // keys 는 배열(고정 목록) 또는 함수(저장소를 훑어 매번 계산) 둘 다 됩니다.
    var staticKeys = Array.isArray(opts.keys) ? opts.keys.filter(function (k) { return typeof k === 'string' && k; }) : [];
    var keySource = typeof opts.keys === 'function' ? opts.keys : function () { return staticKeys; };
    function currentKeys() {
      var list = [];
      try { list = keySource() || []; } catch (e) { list = []; }
      if (!Array.isArray(list)) list = [];
      var out = [];
      list.forEach(function (k) {
        if (typeof k !== 'string' || !k) return;
        if (k === metaKey || k === metaKey + '_backup') return;
        if (out.indexOf(k) === -1) out.push(k);
      });
      return out;
    }
    function hasSyncKey(key) {
      var list = currentKeys();
      for (var i = 0; i < list.length; i++) if (list[i] === key) return true;
      return false;
    }
    var getToken = typeof opts.getToken === 'function' ? opts.getToken : function () { return ''; };
    var deviceLabel = String(opts.deviceLabel || guessDeviceLabel()).slice(0, 60);
    var debounceMs = Math.max(400, Number(opts.debounceMs) || 1500);
    var onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : function () {};
    var onApplied = typeof opts.onApplied === 'function' ? opts.onApplied : function () {};
    var onError = typeof opts.onError === 'function' ? opts.onError : function () {};

    var meta = readMeta();
    if (!meta.deviceId) { meta.deviceId = randomId(); saveMeta(); }
    var timer = null;
    var dirty = false;
    var running = false;
    var queued = false;
    var lastState = { state: 'idle' };

    function readMeta() {
      try {
        var raw = global.localStorage.getItem(metaKey);
        var parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (e) {
        return {};
      }
    }

    function saveMeta() {
      try {
        global.localStorage.setItem(metaKey, JSON.stringify(meta));
      } catch (e) {}
    }

    function report(state, extra) {
      lastState = Object.assign({ state: state, app: app }, extra || {});
      try { onStatus(lastState); } catch (e) {}
      return lastState;
    }

    function snapshot() {
      var list = currentKeys();
      var out = { v: 1, app: app, device: deviceLabel, savedAt: Date.now(), keys: {} };
      for (var i = 0; i < list.length; i++) {
        var raw = null;
        try { raw = global.localStorage.getItem(list[i]); } catch (e) { raw = null; }
        if (raw !== null && raw !== undefined && raw !== '') out.keys[list[i]] = raw;
      }
      return out;
    }

    function snapshotText() {
      return JSON.stringify(snapshot());
    }

    function authToken() {
      return Promise.resolve(getToken()).then(function (token) {
        if (!token) {
          var err = new Error('no_google_token');
          err.code = 'no_google_token';
          throw err;
        }
        return token;
      });
    }

    function call(path, body) {
      return authToken().then(function (token) {
        return global.fetch(worker + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
          body: JSON.stringify(body || {}),
        });
      }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (!res.ok) {
            var err = new Error((data && data.error) || ('http_' + res.status));
            err.status = res.status;
            err.data = data;
            throw err;
          }
          return data || {};
        });
      });
    }

    /** 원격 상태를 이 기기에 내려받습니다. 덮어쓰기 전 값은 백업해 둡니다. */
    function applyRemote(remote) {
      var payload;
      try {
        payload = JSON.parse(remote.payload_json || '{}');
      } catch (e) {
        throw new Error('remote_payload_broken');
      }
      var remoteKeys = (payload && payload.keys) || {};
      var backup = { at: Date.now(), device: deviceLabel, keys: {} };
      var changed = false;
      var list = currentKeys();
      list.forEach(function (key) {
        var current = null;
        try { current = global.localStorage.getItem(key); } catch (e) { current = null; }
        var next = remoteKeys[key];
        if (typeof next !== 'string') next = null;
        if (next === current) return;
        changed = true;
        backup.keys[key] = current;
        try {
          if (next === null) global.localStorage.removeItem(key);
          else global.localStorage.setItem(key, next);
        } catch (e) {}
      });
      if (changed) {
        try { global.localStorage.setItem(metaKey + '_backup', JSON.stringify(backup)); } catch (e) {}
      }
      meta.lastAppliedUpdatedAt = Number(remote.updated_at) || 0;
      meta.lastAppliedRevision = Number(remote.revision) || 0;
      meta.account = remote.sync_email || meta.account || '';
      meta.lastPushedHash = fnvHash(snapshotText());
      saveMeta();
      dirty = false;
      return changed;
    }

    function pull() {
      return call('/api/sync/pull', { app_name: app });
    }

    function flush() {
      if (running) { queued = true; return Promise.resolve(lastState); }
      var text = snapshotText();
      var bytes = utf8Bytes(text);
      if (bytes > MAX_PAYLOAD_BYTES) {
        return Promise.resolve(report('too_large', { bytes: bytes, limit: MAX_PAYLOAD_BYTES }));
      }
      var hash = fnvHash(text);
      if (hash === meta.lastPushedHash && !dirty) {
        return Promise.resolve(report('unchanged'));
      }
      running = true;
      report('pushing');
      return call('/api/sync/push', {
        app_name: app,
        payload_json: text,
        updated_at: Date.now(),
        device_label: deviceLabel,
      }).then(function (data) {
        running = false;
        queued = false;
        if (data && data.conflict) {
          // 다른 기기가 더 최신 상태를 올렸다. 그쪽을 받아 온다.
          return pull().then(function (remote) {
            if (remote && remote.exists) {
              var changed = applyRemote(remote);
              report('pulled', { changed: changed, updated_at: remote.updated_at, account: remote.sync_email });
              if (changed) { try { onApplied(remote); } catch (e) {} }
            }
            return lastState;
          });
        }
        meta.account = (data && data.sync_email) || meta.account || '';
        meta.lastPushedHash = hash;
        meta.lastPushedUpdatedAt = Number(data && data.updated_at) || Date.now();
        meta.lastAppliedUpdatedAt = Math.max(Number(meta.lastAppliedUpdatedAt) || 0, meta.lastPushedUpdatedAt);
        saveMeta();
        dirty = false;
        return report('synced', { updated_at: meta.lastPushedUpdatedAt, revision: data && data.revision });
      }).catch(function (err) {
        running = false;
        if (queued) { queued = false; setTimeout(scheduleFlush, 3000); }
        try { onError(err); } catch (e) {}
        return report('error', { error: String((err && (err.code || err.message)) || err), status: err && err.status });
      });
    }

    function scheduleFlush() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; flush(); }, debounceMs);
    }

    function markDirty() {
      dirty = true;
      scheduleFlush();
    }

    /** 앱을 열 때 한 번. 원격이 더 최신이면 내려받고, 아니면 이 기기 상태를 올립니다. */
    function boot() {
      patchStorage();
      return authToken().then(function () {
        return pull();
      }).then(function (remote) {
        if (!remote || !remote.exists) {
          dirty = true;
          return flush().then(function () { return lastState; });
        }
        var applied = Number(meta.lastAppliedUpdatedAt) || 0;
        var remoteTs = Number(remote.updated_at) || 0;
        if (remoteTs > applied && !dirty) {
          var changed = applyRemote(remote);
          report('pulled', { changed: changed, updated_at: remoteTs, account: remote.sync_email });
          if (changed) { try { onApplied(remote); } catch (e) {} }
          return lastState;
        }
        dirty = true;
        return flush().then(function () { return lastState; });
      }).catch(function (err) {
        try { onError(err); } catch (e) {}
        return report('error', { error: String((err && (err.code || err.message)) || err), status: err && err.status });
      });
    }

    function status() {
      return authToken().then(function () { return call('/api/sync/status', {}); }).then(function (data) {
        meta.account = data.sync_email || meta.account || '';
        saveMeta();
        return data;
      });
    }

    function disconnect() {
      // 원격 상태는 남기고, 이 기기만 동기화에서 뺍니다.
      var keep = { deviceId: meta.deviceId };
      meta = keep;
      saveMeta();
      dirty = false;
      return report('disconnected');
    }

    var instance = {
      app: app,
      version: VERSION,
      boot: boot,
      pull: pull,
      flush: flush,
      status: status,
      disconnect: disconnect,
      markDirty: markDirty,
      snapshot: snapshot,
      deviceLabel: deviceLabel,
      get state() { return lastState; },
      get meta() { return Object.assign({}, meta); },
      __onStorageSet: function (key) {
        if (hasSyncKey(key)) markDirty();
      },
    };
    instances.push(instance);
    return instance;
  }

  global.CloudSync = {
    create: create,
    VERSION: VERSION,
    utf8Bytes: utf8Bytes,
    hash: fnvHash,
    deviceLabel: guessDeviceLabel,
  };
})(typeof window !== 'undefined' ? window : this);
