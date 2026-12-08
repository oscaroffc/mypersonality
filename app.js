/* My Personality Profile
   Static React frontend for GitHub Pages. Admin writes are sent to a Cloudflare Worker,
   which securely commits personality data and images to the connected GitHub repository.
*/
(function () {
  'use strict';

  if (!window.React || !window.ReactDOM) {
    document.getElementById('root').innerHTML = '<main class="fatal-error"><h1>React tidak dapat dimuat.</h1><p>Pastikan file vendor/react.production.min.js dan react-dom.production.min.js ada di dalam folder vendor.</p></main>';
    return;
  }

  var h = React.createElement;
  var SESSION_KEY = 'my-personality-profile-admin-token';

  // Hash routing works on GitHub Pages project sites and direct Acode previews.
  function usesHashRoutes() { return true; }

  function getApiUrl() {
    var configured = window.APP_CONFIG && window.APP_CONFIG.API_URL;
    return typeof configured === 'string' ? configured.replace(/\/$/, '') : '';
  }

  function getSessionToken() {
    try { return sessionStorage.getItem(SESSION_KEY) || ''; } catch (error) { return ''; }
  }

  var SYSTEMS = [
    { id: 'socionics', name: 'Socionics', source: 'Socionica', url: 'https://socionica.eu/en/socionics-test/', intro: 'A typology framework focused on information processing, psychological preferences, and intertype relations.' },
    { id: 'instinctual-variant', name: 'Instinctual Variant', source: 'Enneagram Genius', url: 'https://www.enneagramgenius.com/enneagram-test', intro: 'An Enneagram-related framework describing instinctual priorities, commonly discussed as self-preservation, social, and one-to-one.' },
    { id: 'tritype-enneagram', name: 'Tritype Enneagram', source: 'Psychology.com', url: 'https://psychology.com/tests/enneagram-tritype', intro: 'A model that combines Enneagram patterns from the three centers: head, heart, and body.' },
    { id: 'psychosophy', name: 'Psychosophy', source: 'TypeMyVibe', url: 'https://typemyvibe.ai/test/attitudinal-psyche/', intro: 'A typology system that describes attitudes toward four areas: will, logic, emotion, and physics.' },
    { id: 'amatorics', name: 'Amatorics', source: '', url: '', intro: 'A dedicated space for your Amatorics result and personal interpretation.' },
    { id: 'sexoristics', name: 'Sexoristics', source: '', url: '', intro: 'A dedicated space for your Sexoristics result and personal interpretation.' },
    { id: 'rhetoristics', name: 'Rhetoristics', source: '', url: '', intro: 'A dedicated space for your Rhetoristics result and personal interpretation.' },
    { id: 'percy-jackson-cabin', name: 'Percy Jackson Cabin', source: 'PJO Cabin', url: 'https://pjocabin.com/', intro: 'A fictional-universe sorting result that associates a person with a cabin in the Percy Jackson world.' },
    { id: 'four-temperaments', name: '4 Temperament', source: '4 Temperaments', url: 'https://4temperaments.org/', intro: 'A classic temperament framework commonly presented through sanguine, choleric, melancholic, and phlegmatic patterns.' },
    { id: 'delfa', name: 'DELFA', source: '', url: '', intro: 'A dedicated space for your DELFA result and personal interpretation.' },
    { id: 'big-five', name: 'Big Five', source: 'IPIP Test', url: 'https://ipiptest.com/id/', intro: 'A personality framework that describes five broad trait dimensions: openness, conscientiousness, extraversion, agreeableness, and neuroticism.' },
    { id: 'moral-alignment', name: 'Moral Alignment', source: 'CV.CM', url: 'https://cv.cm/id/tests/alignment/', intro: 'A fictional alignment framework that places characters or people along moral and ethical axes.' },
    { id: 'mbti', name: 'MBTI', source: 'OpenJung', url: 'https://openjung.org/test', intro: 'A four-letter typology framework describing preferences across four pairs of personality dimensions.' },
    { id: 'life-path', name: 'Life Path', source: 'World Numerology', url: 'https://www.worldnumerology.com/', intro: 'A numerology concept based on date-of-birth calculations. It is a symbolic interpretation system, not a scientific personality assessment.' },
    { id: 'zodiac', name: 'Zodiac', source: 'Astro-Seek', url: 'https://horoscopes.astro-seek.com/', intro: 'An astrological framework that interprets zodiac placements and their traditional symbolic meanings.' },
    { id: 'destiny-matrix', name: 'Destiny Matrix', source: 'Matrix Destiny', url: 'https://matrix-destiny.com/', intro: 'A numerology-based symbolic system that interprets numbers and positions in a destiny matrix.' },
    { id: 'natal-chart', name: 'Natal Chart', source: 'NatalChart.ai', url: 'https://www.natalchart.ai/free-natal-chart', intro: 'An astrological chart based on the sky positions associated with a birth date, time, and place.' },
    { id: 'shio', name: 'Shio', source: 'China Highlights', url: 'https://www.chinahighlights.com/travelguide/chinese-zodiac/', intro: 'The Chinese zodiac system, which associates birth years with one of twelve zodiac animals.' }
  ];

  function readResults() { return {}; }

  function currentRoute() {
    if (usesHashRoutes()) {
      var routeQuery = new URLSearchParams(location.search).get('p');
      if (routeQuery) {
        var requestedRoute = normalizeRoute(routeQuery);
        var basePath = new URL(document.baseURI).pathname;
        var cleanPath = basePath + requestedRoute.replace(/^\//, '');
        if (location.pathname !== cleanPath) history.replaceState({}, '', cleanPath);
        return requestedRoute;
      }
      var hashRoute = location.hash ? location.hash.slice(1) : '';
      if (hashRoute) return normalizeRoute(hashRoute);
      var siteBase = new URL(document.baseURI).pathname;
      if (siteBase !== '/' && location.pathname.indexOf(siteBase) === 0) {
        var nestedRoute = location.pathname.slice(siteBase.length);
        if (nestedRoute) return normalizeRoute('/' + nestedRoute);
      }
      var queryPage = new URLSearchParams(location.search).get('page');
      if (queryPage === 'admin') return '/admin';
      if (queryPage === 'systems') return '/personality';
      if (queryPage === 'test-links') return '/test-links';
      return '/';
    }
    return normalizeRoute(location.pathname);
  }

  function normalizeRoute(path) {
    var clean = (path || '/').replace(/\\/g, '/').replace(/\/+$/, '') || '/';
    if (clean.endsWith('/index.html')) return '/';
    return clean;
  }

  function navigate(path) {
    if (usesHashRoutes()) {
      location.hash = path;
    } else {
      history.pushState({}, '', path);
      window.dispatchEvent(new Event('app:navigate'));
      window.scrollTo(0, 0);
    }
  }

  function systemById(id) {
    for (var i = 0; i < SYSTEMS.length; i++) if (SYSTEMS[i].id === id) return SYSTEMS[i];
    return null;
  }

  function textOrEmpty(value) {
    return typeof value === 'string' ? value : '';
  }

  function App(props, context, updater) {
    React.Component.call(this, props, context, updater);
    this.state = {
      route: currentRoute(),
      results: readResults(),
      adminAuthed: !!getSessionToken(),
      adminToken: getSessionToken(),
      saving: false,
      password: '',
      loginError: '',
      selectedId: 'socionics',
      formResult: '',
      formDescription: '',
      formImage: '',
      imageChanged: false,
      removeImage: false,
      formMessage: '',
      formError: '',
      imageName: '',
      mobileMenuOpen: false
    };
    this.handleRouteChange = this.handleRouteChange.bind(this);
    this.onHashChange = this.onHashChange.bind(this);
    this.onPopState = this.onPopState.bind(this);
    this.onNavigate = this.onNavigate.bind(this);
    this.login = this.login.bind(this);
    this.logout = this.logout.bind(this);
    this.saveResult = this.saveResult.bind(this);
    this.deleteResult = this.deleteResult.bind(this);
    this.clearImage = this.clearImage.bind(this);
    this.handleImage = this.handleImage.bind(this);
    this.downloadDatabase = this.downloadDatabase.bind(this);
  }
  App.prototype = Object.create(React.Component.prototype);
  App.prototype.constructor = App;

  App.prototype.componentDidMount = function () {
    window.addEventListener('hashchange', this.onHashChange);
    window.addEventListener('popstate', this.onPopState);
    window.addEventListener('app:navigate', this.onNavigate);
    this.loadPublishedResults();
    if (this.state.adminAuthed) this.loadSelected(this.state.selectedId);
  };
  App.prototype.componentWillUnmount = function () {
    window.removeEventListener('hashchange', this.onHashChange);
    window.removeEventListener('popstate', this.onPopState);
    window.removeEventListener('app:navigate', this.onNavigate);
  };
  App.prototype.loadPublishedResults = function () {
    var self = this;
    var manifestUrl = new URL('database/manifest.json', document.baseURI);
    manifestUrl.searchParams.set('v', String(Date.now()));
    fetch(manifestUrl.toString(), { headers: { 'Accept': 'application/json' }, cache: 'no-store' })
      .then(function (response) { if (!response.ok) throw new Error('Database GitHub belum tersedia.'); return response.json(); })
      .then(function (payload) {
        var published = payload && payload.results ? payload.results : {};
        self.setState({ results: published }, function () {
          if (self.state.adminAuthed) self.loadSelected(self.state.selectedId);
        });
      })
      .catch(function () { self.setState({ results: {} }); });
  };

  App.prototype.handleRouteChange = function () {
    this.setState({ route: currentRoute(), mobileMenuOpen: false });
    window.scrollTo(0, 0);
  };
  App.prototype.onHashChange = function () { if (usesHashRoutes()) this.handleRouteChange(); };
  App.prototype.onPopState = function () { this.handleRouteChange(); };
  App.prototype.onNavigate = function () { this.handleRouteChange(); };

  App.prototype.go = function (path) {
    navigate(path);
    if (usesHashRoutes()) this.setState({ route: path, mobileMenuOpen: false });
  };

  App.prototype.login = function (event) {
    event.preventDefault();
    var self = this;
    var apiUrl = getApiUrl();
    if (!apiUrl) {
      this.setState({ loginError: 'Worker API belum dikonfigurasi. Isi API_URL pada config.js terlebih dahulu.' });
      return;
    }
    fetch(apiUrl + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: this.state.password })
    }).then(function (response) {
      return response.json().then(function (payload) {
        if (!response.ok) throw new Error(payload.error || 'Password tidak sesuai.');
        return payload;
      });
    }).then(function (payload) {
      if (!payload.token) throw new Error('Worker tidak mengembalikan token sesi.');
      try { sessionStorage.setItem(SESSION_KEY, payload.token); } catch (error) { /* session may be unavailable */ }
      self.setState({ adminAuthed: true, adminToken: payload.token, password: '', loginError: '', formMessage: '' }, function () {
        self.loadPublishedResults();
      });
    }).catch(function (error) {
      self.setState({ loginError: error.message || 'Login gagal. Periksa Worker dan password.' });
    });
  };

  App.prototype.logout = function () {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (error) { /* ignore */ }
    this.setState({ adminAuthed: false, adminToken: '', password: '', formMessage: '' });
  };

  App.prototype.loadSelected = function (id) {
    var existing = this.state.results[id] || {};
    this.setState({
      selectedId: id,
      formResult: textOrEmpty(existing.result),
      formDescription: textOrEmpty(existing.description),
      formImage: textOrEmpty(existing.image),
      imageChanged: false,
      removeImage: false,
      imageName: existing.image ? 'Gambar tersimpan' : '',
      formMessage: '',
      formError: ''
    });
  };

  App.prototype.saveResult = function (event) {
    event.preventDefault();
    var self = this;
    var id = this.state.selectedId;
    var resultText = this.state.formResult.trim();
    var description = this.state.formDescription.trim();
    if (!resultText && !description && !this.state.formImage) {
      this.setState({ formError: 'Isi hasil, deskripsi, atau tambahkan gambar sebelum menyimpan.', formMessage: '' });
      return;
    }
    var apiUrl = getApiUrl();
    if (!apiUrl || !this.state.adminToken) {
      this.setState({ formError: 'Sesi admin atau alamat Worker belum tersedia. Silakan login kembali.', formMessage: '' });
      return;
    }
    var imageDataUrl = this.state.imageChanged && /^data:image\//.test(this.state.formImage) ? this.state.formImage : '';
    this.setState({ saving: true, formError: '', formMessage: 'Menyimpan langsung ke GitHub…' });
    fetch(apiUrl + '/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + this.state.adminToken },
      body: JSON.stringify({
        systemId: id,
        result: resultText,
        description: description,
        imageDataUrl: imageDataUrl,
        removeImage: this.state.removeImage
      })
    }).then(function (response) {
      return response.json().then(function (payload) {
        if (!response.ok) throw new Error(payload.error || 'Gagal menyimpan ke GitHub.');
        return payload;
      });
    }).then(function (payload) {
      var updated = Object.assign({}, self.state.results);
      updated[id] = payload.record;
      self.setState({
        results: updated,
        imageChanged: false,
        removeImage: false,
        saving: false,
        formImage: payload.record.image || '',
        imageName: payload.record.image ? 'Gambar tersimpan di GitHub' : '',
        formMessage: 'Berhasil disimpan ke GitHub. GitHub Pages akan menerbitkan perubahan untuk semua pengunjung.',
        formError: ''
      });
      var imageInput = document.getElementById('admin-image');
      if (imageInput) imageInput.value = '';
    }).catch(function (error) {
      if (/401|sesi admin|token/i.test(error.message || '')) {
        try { sessionStorage.removeItem(SESSION_KEY); } catch (ignore) { /* ignore */ }
        self.setState({ adminAuthed: false, adminToken: '', saving: false, formError: 'Sesi admin berakhir. Silakan login kembali.', formMessage: '' });
        return;
      }
      self.setState({ saving: false, formError: error.message || 'Penyimpanan ke GitHub gagal.', formMessage: '' });
    });
  };

  App.prototype.deleteResult = function () {
    var self = this;
    var id = this.state.selectedId;
    if (!this.state.results[id]) return;
    if (!window.confirm('Hapus hasil untuk sistem ini dari GitHub?')) return;
    var apiUrl = getApiUrl();
    if (!apiUrl || !this.state.adminToken) {
      this.setState({ formError: 'Sesi admin atau alamat Worker belum tersedia.', formMessage: '' });
      return;
    }
    this.setState({ saving: true, formError: '', formMessage: 'Menghapus hasil dari GitHub…' });
    fetch(apiUrl + '/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + this.state.adminToken },
      body: JSON.stringify({ systemId: id, delete: true })
    }).then(function (response) {
      return response.json().then(function (payload) {
        if (!response.ok) throw new Error(payload.error || 'Gagal menghapus hasil.');
        return payload;
      });
    }).then(function () {
      var updated = Object.assign({}, self.state.results);
      delete updated[id];
      self.setState({
        results: updated, formResult: '', formDescription: '', formImage: '', imageName: '',
        imageChanged: false, removeImage: false, saving: false,
        formMessage: 'Hasil dihapus dari GitHub.', formError: ''
      });
      var imageInput = document.getElementById('admin-image');
      if (imageInput) imageInput.value = '';
    }).catch(function (error) {
      self.setState({ saving: false, formError: error.message || 'Gagal menghapus hasil.', formMessage: '' });
    });
  };

  function toSlug(value) {
    return String(value || 'result').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'result';
  }

  function bytesFromBase64DataUrl(dataUrl) {
    var match = /^data:[^;]+;base64,([\s\S]+)$/.exec(dataUrl || '');
    if (!match) throw new Error('Format gambar tidak valid.');
    var binary = atob(match[1]);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function crc32(bytes) {
    var crc = -1;
    for (var i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (var bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
    return (crc ^ -1) >>> 0;
  }

  function write16(view, offset, value) { view.setUint16(offset, value, true); }
  function write32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }

  function createStoredZip(files) {
    var encoder = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var localOffset = 0;
    var now = new Date();
    var dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
    var dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

    files.forEach(function (file) {
      var nameBytes = encoder.encode(file.name);
      var data = file.data instanceof Uint8Array ? file.data : encoder.encode(String(file.data));
      var checksum = crc32(data);
      var local = new Uint8Array(30 + nameBytes.length + data.length);
      var lv = new DataView(local.buffer);
      write32(lv, 0, 0x04034b50); write16(lv, 4, 20); write16(lv, 6, 0); write16(lv, 8, 0);
      write16(lv, 10, dosTime); write16(lv, 12, dosDate); write32(lv, 14, checksum);
      write32(lv, 18, data.length); write32(lv, 22, data.length); write16(lv, 26, nameBytes.length); write16(lv, 28, 0);
      local.set(nameBytes, 30); local.set(data, 30 + nameBytes.length);
      localParts.push(local);

      var central = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(central.buffer);
      write32(cv, 0, 0x02014b50); write16(cv, 4, 20); write16(cv, 6, 20); write16(cv, 8, 0); write16(cv, 10, 0);
      write16(cv, 12, dosTime); write16(cv, 14, dosDate); write32(cv, 16, checksum);
      write32(cv, 20, data.length); write32(cv, 24, data.length); write16(cv, 28, nameBytes.length);
      write16(cv, 30, 0); write16(cv, 32, 0); write16(cv, 34, 0); write16(cv, 36, 0); write32(cv, 38, 0); write32(cv, 42, localOffset);
      central.set(nameBytes, 46); centralParts.push(central);
      localOffset += local.length;
    });

    var centralSize = centralParts.reduce(function (sum, item) { return sum + item.length; }, 0);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    write32(ev, 0, 0x06054b50); write16(ev, 4, 0); write16(ev, 6, 0);
    write16(ev, 8, files.length); write16(ev, 10, files.length);
    write32(ev, 12, centralSize); write32(ev, 16, localOffset); write16(ev, 20, 0);
    return new Blob(localParts.concat(centralParts, [end]), { type: 'application/zip' });
  }

  App.prototype.downloadDatabase = function () {
    var self = this;
    var records = {};
    var files = [];
    var work = [];
    var current = this.state.results || {};

    SYSTEMS.forEach(function (system) {
      files.push({ name: 'database/' + system.id + '/', data: '' });
      var saved = current[system.id];
      if (!saved || (!saved.result && !saved.description && !saved.image)) return;
      var slug = toSlug(saved.result || system.name);
      var base = 'database/' + system.id + '/' + slug;
      records[system.id] = {
        result: saved.result || '',
        description: saved.description || '',
        image: '',
        updatedAt: saved.updatedAt || new Date().toISOString()
      };
      var txt = 'Result: ' + (saved.result || '') + '\n\n' + (saved.description || '') + '\n';
      files.push({ name: base + '.txt', data: txt });
      if (saved.image) {
        var imagePromise;
        if (saved.image.indexOf('data:image/') === 0) {
          imagePromise = Promise.resolve(bytesFromBase64DataUrl(saved.image));
        } else {
          imagePromise = fetch(new URL(saved.image, document.baseURI).toString()).then(function (response) {
            if (!response.ok) throw new Error('Gambar yang sudah tersimpan tidak dapat diambil.');
            return response.arrayBuffer();
          }).then(function (buffer) { return new Uint8Array(buffer); });
        }
        work.push(imagePromise.then(function (bytes) {
          records[system.id].image = '/' + base + '.jpg';
          files.push({ name: base + '.jpg', data: bytes });
        }));
      }
    });

    this.setState({ formError: '', formMessage: 'Menyiapkan file database…' });
    Promise.all(work).then(function () {
      var manifest = { version: 1, generatedAt: new Date().toISOString(), results: records };
      files.unshift({ name: 'database/manifest.json', data: JSON.stringify(manifest, null, 2) });
      var zip = createStoredZip(files);
      var url = URL.createObjectURL(zip);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'my-personality-profile-database.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      self.setState({ formMessage: 'File backup database berhasil diunduh. Data utama tetap tersimpan di GitHub.', formError: '' });
    }).catch(function (error) {
      self.setState({ formError: error.message || 'Gagal membuat database ZIP.', formMessage: '' });
    });
  };

  App.prototype.handleImage = function (event) {
    var file = event.target.files && event.target.files[0];
    var self = this;
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      this.setState({ formError: 'File harus berupa gambar.', formMessage: '' });
      event.target.value = '';
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxSide = 1000;
        var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var data = canvas.toDataURL('image/jpeg', 0.75);
        self.setState({ formImage: data, imageChanged: true, removeImage: false, imageName: file.name, formError: '', formMessage: '' });
      };
      img.onerror = function () { self.setState({ formError: 'Gambar tidak dapat dibaca.', formMessage: '' }); };
      img.src = reader.result;
    };
    reader.onerror = function () { self.setState({ formError: 'Gagal membaca file gambar.', formMessage: '' }); };
    reader.readAsDataURL(file);
  };

  App.prototype.clearImage = function () {
    this.setState({ formImage: '', imageChanged: true, removeImage: true, imageName: '', formMessage: '', formError: '' });
    var input = document.getElementById('admin-image');
    if (input) input.value = '';
  };

  App.prototype.renderSidebar = function (active) {
    var self = this;
    var navItems = [
      { path: '/', label: 'Home', mark: '01' },
      { path: '/personality', label: 'Personality Systems', mark: '02' },
      { path: '/test-links', label: 'Test Links', mark: '03' }
    ];
    return h('aside', { className: 'sidebar' },
      h('button', { className: 'brand', onClick: function () { self.go('/'); }, 'aria-label': 'Kembali ke halaman utama' },
        h('span', { className: 'brand-mark' }, 'M'),
        h('span', { className: 'brand-name' }, 'My Personality', h('br'), 'Profile')
      ),
      h('nav', { className: 'side-nav', 'aria-label': 'Navigasi utama' }, navItems.map(function (item) {
        var selected = active === item.path || (item.path === '/personality' && active.indexOf('/personality/') === 0);
        return h('a', { key: item.path, href: item.path, className: 'nav-link' + (selected ? ' active' : ''), onClick: function (e) { e.preventDefault(); self.go(item.path); } },
          h('span', { className: 'nav-number' }, item.mark), h('span', null, item.label)
        );
      })),
      h('div', { className: 'sidebar-note' }, h('span', { className: 'note-rule' }), h('p', null, 'A personal archive', h('br'), 'of personality systems.')),
      h('div', { className: 'sidebar-bottom' }, 'PERSONALITY · TYPOLOGY · NOTES')
    );
  };

  App.prototype.renderTopbar = function (kicker) {
    return h('div', { className: 'topbar' },
      h('div', { className: 'topbar-kicker' }, kicker || 'PERSONAL TYPOLOGY ARCHIVE'),
      h('div', { className: 'topbar-date' }, '18 SYSTEMS')
    );
  };

  App.prototype.renderSystemCard = function (system, index, compact) {
    var self = this;
    var item = this.state.results[system.id] || {};
    var summary = item.result || 'Belum diisi';
    return h('a', {
      key: system.id,
      className: 'system-card' + (compact ? ' compact' : ''),
      href: '/personality/' + system.id,
      onClick: function (e) { e.preventDefault(); self.go('/personality/' + system.id); }
    },
      h('span', { className: 'system-index' }, String(index + 1).padStart(2, '0')),
      h('span', { className: 'system-card-main' },
        h('span', { className: 'system-name' }, system.name),
        h('span', { className: 'system-result' }, summary)
      ),
      h('span', { className: 'card-arrow', 'aria-hidden': 'true' }, '↗')
    );
  };

  App.prototype.renderHome = function () {
    var self = this;
    return h('main', { className: 'content' },
      this.renderTopbar('HOME / OVERVIEW'),
      h('section', { className: 'hero' },
        h('div', { className: 'hero-copy' },
          h('p', { className: 'eyebrow' }, 'A PERSONAL TYPOLOGY ARCHIVE'),
          h('h1', null, 'My Personality', h('br'), h('em', null, 'Profile')),
          h('p', { className: 'hero-description' }, 'A collected view of my personality across 18 different systems — organized in one quiet, personal space.'),
          h('div', { className: 'hero-actions' },
            h('button', { className: 'button button-primary', onClick: function () { self.go('/personality'); } }, 'Explore the systems', h('span', null, '→')),
            h('button', { className: 'text-button', onClick: function () { self.go('/test-links'); } }, 'View test sources')
          )
        ),
        h('div', { className: 'hero-aside' },
          h('span', { className: 'hero-aside-label' }, 'THE COLLECTION'),
          h('strong', null, '18'),
          h('span', { className: 'hero-aside-title' }, 'Personality systems'),
          h('span', { className: 'hero-aside-divider' }),
          h('span', { className: 'hero-aside-small' }, 'One place to keep the results and notes from each system.')
        )
      ),
      h('section', { className: 'section-block' },
        h('div', { className: 'section-heading' },
          h('div', null, h('p', { className: 'eyebrow' }, 'THE DIRECTORY'), h('h2', null, 'Personality systems')),
          h('button', { className: 'inline-link', onClick: function () { self.go('/personality'); } }, 'View all 18  →')
        ),
        h('div', { className: 'system-grid home-grid' }, SYSTEMS.map(function (system, index) { return self.renderSystemCard(system, index, false); }))
      ),
      h('section', { className: 'quiet-note' },
        h('span', { className: 'quiet-note-mark' }, '“'),
        h('p', null, 'Each system offers a different lens. This archive keeps the results together without reducing a person to a single label.'),
        h('span', { className: 'quiet-note-caption' }, 'MY PERSONALITY PROFILE')
      )
    );
  };

  App.prototype.renderDirectory = function () {
    var self = this;
    return h('main', { className: 'content' },
      this.renderTopbar('PERSONALITY / DIRECTORY'),
      h('section', { className: 'page-intro' },
        h('p', { className: 'eyebrow' }, 'THE COLLECTION · 01—18'),
        h('h1', null, 'Personality systems'),
        h('p', null, 'Browse each system to view its saved result, image (when provided), and personal description.')
      ),
      h('div', { className: 'system-grid directory-grid' }, SYSTEMS.map(function (system, index) { return self.renderSystemCard(system, index, false); }))
    );
  };

  App.prototype.renderDetail = function (system) {
    var self = this;
    var saved = this.state.results[system.id] || {};
    var hasImage = !!saved.image;
    return h('main', { className: 'content' },
      this.renderTopbar('PERSONALITY / ' + system.name.toUpperCase()),
      h('div', { className: 'breadcrumb' },
        h('button', { onClick: function () { self.go('/personality'); } }, 'Personality systems'),
        h('span', null, '/'), h('span', { className: 'breadcrumb-current' }, system.name)
      ),
      h('section', { className: 'detail-heading' },
        h('p', { className: 'eyebrow' }, 'PERSONALITY SYSTEM'),
        h('h1', null, system.name),
        h('p', null, system.intro)
      ),
      h('section', { className: 'detail-layout' },
        hasImage ? h('div', { className: 'detail-image-wrap' }, h('img', { className: 'detail-image', src: saved.image, alt: 'Gambar untuk ' + system.name })) : null,
        h('div', { className: 'detail-main-card' + (hasImage ? '' : ' full-width') },
          h('p', { className: 'eyebrow' }, 'MY RESULT'),
          h('h2', { className: 'result-heading' }, saved.result || 'Hasil belum diisi'),
          saved.description ? h('div', { className: 'description-text' }, saved.description.split('\n').map(function (line, i) { return h('p', { key: i }, line || '\u00a0'); })) : h('p', { className: 'empty-description' }, 'Deskripsi pribadi untuk sistem ini belum ditambahkan.'),
          h('div', { className: 'detail-card-footer' }, saved.updatedAt ? 'Terakhir diperbarui ' + new Date(saved.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Personal notes will appear here')
        )
      ),
      h('div', { className: 'detail-bottom' },
        h('span', null, 'A PERSONAL RECORD'),
        h('button', { className: 'inline-link', onClick: function () { self.go('/personality'); } }, '← Back to all systems')
      )
    );
  };

  App.prototype.renderTestLinks = function () {
    return h('main', { className: 'content' },
      this.renderTopbar('RESOURCES / TEST LINKS'),
      h('section', { className: 'page-intro' },
        h('p', { className: 'eyebrow' }, 'REFERENCE SOURCES'),
        h('h1', null, 'Test links'),
        h('p', null, 'The original websites used as references for each personality test. External links open in a new tab.')
      ),
      h('div', { className: 'links-table' },
        h('div', { className: 'links-table-head' }, h('span', null, 'PERSONALITY SYSTEM'), h('span', null, 'SOURCE WEBSITE'), h('span', null, 'LINK')),
        SYSTEMS.map(function (system, index) {
          return h('div', { className: 'link-row', key: system.id },
            h('div', { className: 'link-system' }, h('span', { className: 'link-index' }, String(index + 1).padStart(2, '0')), h('span', null, system.name)),
            h('div', { className: 'link-source' }, system.source || 'Belum ditemukan'),
            h('div', { className: 'link-action' }, system.url ? h('a', { href: system.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open source ↗') : h('span', { className: 'not-found' }, 'Not available'))
          );
        })
      ),
      h('p', { className: 'links-footnote' }, 'Sources are listed as provided. Availability and test content are controlled by their respective websites.')
    );
  };

  App.prototype.renderAdminLogin = function () {
    var self = this;
    return h('main', { className: 'admin-screen' },
      h('div', { className: 'admin-login-card' },
        h('span', { className: 'admin-monogram' }, 'M'),
        h('p', { className: 'eyebrow' }, 'PRIVATE AREA'),
        h('h1', null, 'Admin access'),
        h('p', { className: 'admin-intro' }, 'Sign in to manage the public personality archive.'),
        h('form', { onSubmit: this.login },
          h('label', { className: 'field-label', htmlFor: 'admin-password' }, 'Password'),
          h('input', { id: 'admin-password', className: 'text-input', type: 'password', value: this.state.password, onChange: function (e) { self.setState({ password: e.target.value, loginError: '' }); }, placeholder: 'Admin password', autoComplete: 'current-password' }),
          this.state.loginError ? h('p', { className: 'form-error' }, this.state.loginError) : null,
          h('button', { className: 'button button-primary button-wide', type: 'submit' }, 'Continue')
        ),
        h('button', { className: 'back-home', onClick: function () { self.go('/'); } }, '← Back to website')
      )
    );
  };

  App.prototype.renderAdmin = function () {
    var self = this;
    if (!this.state.adminAuthed) return this.renderAdminLogin();
    var selected = systemById(this.state.selectedId) || SYSTEMS[0];
    return h('main', { className: 'content admin-content' },
      this.renderTopbar('PRIVATE AREA / CONTENT EDITOR'),
      h('section', { className: 'admin-heading' },
        h('div', null, h('p', { className: 'eyebrow' }, 'ADMINISTRATION'), h('h1', null, 'Edit personality result'), h('p', null, 'Add or update the information shown on each personality page.')),
        h('div', { className: 'admin-heading-actions' },
          h('button', { className: 'button button-quiet', onClick: this.downloadDatabase }, 'Download backup ZIP'),
          h('button', { className: 'button button-quiet', onClick: this.logout }, 'Log out')
        )
      ),
      h('form', { className: 'editor-card', onSubmit: this.saveResult },
        h('div', { className: 'editor-section-title' }, h('span', null, '01'), h('div', null, h('h2', null, 'Result details'), h('p', null, 'Choose a system and enter your personal result.'))),
        h('div', { className: 'form-grid' },
          h('div', { className: 'form-field full-field' },
            h('label', { className: 'field-label', htmlFor: 'system-select' }, 'Personality system'),
            h('select', { id: 'system-select', className: 'text-input', value: this.state.selectedId, onChange: function (e) { self.loadSelected(e.target.value); } }, SYSTEMS.map(function (system) { return h('option', { key: system.id, value: system.id }, system.name); }))
          ),
          h('div', { className: 'form-field full-field' },
            h('label', { className: 'field-label', htmlFor: 'result-input' }, 'Your result'),
            h('input', { id: 'result-input', className: 'text-input', type: 'text', value: this.state.formResult, onChange: function (e) { self.setState({ formResult: e.target.value, formMessage: '', formError: '' }); }, placeholder: 'Example: INTJ, 5w4, Sp/Sx...' }),
            h('p', { className: 'field-help' }, 'Nama hasil menjadi nama file. Contoh: INTJ akan disimpan sebagai intj.txt dan intj.jpg bila ada gambar.')
          ),
          h('div', { className: 'form-field full-field' },
            h('label', { className: 'field-label', htmlFor: 'description-input' }, 'Description / personal notes'),
            h('textarea', { id: 'description-input', className: 'text-input text-area', value: this.state.formDescription, onChange: function (e) { self.setState({ formDescription: e.target.value, formMessage: '', formError: '' }); }, placeholder: 'Write your personality description, interpretation, traits, or notes...' })
          ),
          h('div', { className: 'form-field full-field' },
            h('label', { className: 'field-label', htmlFor: 'admin-image' }, 'Image (optional)'),
            h('div', { className: 'upload-row' },
              h('input', { id: 'admin-image', className: 'file-input', type: 'file', accept: 'image/*', onChange: this.handleImage }),
              this.state.imageName ? h('span', { className: 'file-name' }, this.state.imageName) : h('span', { className: 'upload-hint' }, 'No image selected'),
              this.state.formImage ? h('button', { type: 'button', className: 'remove-image', onClick: this.clearImage }, 'Remove image') : null
            ),
            this.state.formImage ? h('img', { className: 'upload-preview', src: this.state.formImage, alt: 'Preview gambar' }) : null,
            h('p', { className: 'field-help' }, 'Opsional. Gambar dikompres menjadi JPG lalu disimpan di folder database pada repository GitHub.')
          )
        ),
        this.state.formError ? h('p', { className: 'form-error' }, this.state.formError) : null,
        this.state.formMessage ? h('p', { className: 'form-success' }, this.state.formMessage) : null,
        h('div', { className: 'editor-actions' },
          h('span', { className: 'editor-note' }, 'Selected: ' + selected.name),
          this.state.results[selected.id] ? h('button', { type: 'button', className: 'button button-quiet', disabled: this.state.saving, onClick: this.deleteResult }, 'Delete result') : null,
          h('button', { type: 'submit', className: 'button button-primary', disabled: this.state.saving }, this.state.saving ? 'Please wait…' : 'Save result')
        )
      ),
      h('div', { className: 'admin-storage-note' }, 'Database utama tersimpan sebagai file di repository GitHub. Setiap Save atau Delete membuat commit baru melalui Worker. Semua pengunjung membaca manifest dan gambar yang sama dari GitHub Pages. Download backup ZIP hanya untuk salinan cadangan.')
    );
  };

  App.prototype.renderNotFound = function () {
    var self = this;
    return h('main', { className: 'content not-found-page' }, h('p', { className: 'eyebrow' }, '404'), h('h1', null, 'Page not found'), h('button', { className: 'button button-primary', onClick: function () { self.go('/'); } }, 'Back home'));
  };

  App.prototype.render = function () {
    var route = this.state.route;
    if (route === '/admin') return h('div', { className: 'app-shell admin-shell' }, this.renderAdmin());

    var active = route.indexOf('/personality') === 0 ? '/personality' : route;
    var content;
    if (route === '/') content = this.renderHome();
    else if (route === '/personality') content = this.renderDirectory();
    else if (route.indexOf('/personality/') === 0) {
      var id = route.slice('/personality/'.length).split('/')[0];
      var system = systemById(id);
      content = system ? this.renderDetail(system) : this.renderNotFound();
    }
    else if (route === '/test-links') content = this.renderTestLinks();
    else content = this.renderNotFound();

    return h('div', { className: 'app-shell' }, this.renderSidebar(active), content);
  };

  ReactDOM.render(h(App), document.getElementById('root'));
})();
