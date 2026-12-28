/*!
 * Copyright (c) 2019-2024 Uriel M. Gomez R., Panax Information Technologies
 * Released under the MIT License.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * 
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * 
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

var xover = {};
var xo = xover;
xover.app = {};
xover.debug = {};
xover.browser = {};
xover.cache = {};
xover.cache.manifest = new Map();
xover.cryptography = {};
xover.cryptography.generateUUID = function () {//from https://stackoverflow.com/questions/105034/how-to-create-a-guid-uuid
	// Public Domain/MIT -- For https we can use Crypto web api
	let d = new Date().getTime();//Timestamp
	let d2 = ((typeof performance !== 'undefined') && performance.now && (performance.now() * 1000)) || 0;//Time in microseconds since page-load or 0 if unsupported
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
		let r = Math.random() * 16;//random number between 0 and 16
		if (d > 0) {//Use timestamp until depleted
			r = (d + r) % 16 | 0;
			d = Math.floor(d / 16);
		} else {//Use microseconds since page-load if supported
			r = (d2 + r) % 16 | 0;
			d2 = Math.floor(d2 / 16);
		}
		return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
	});
}
xover.cryptography.decodeJwt = function (token) {//from https://stackoverflow.com/questions/38552003/how-to-decode-jwt-token-in-javascript-without-using-a-library
	let base64Url = token.split('.')[1];
	let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
	let jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
		return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
	}).join(''));

	return JSON.parse(jsonPayload);
}
xover.cryptography.encodeBase64 = function (str) {
	return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function (match, p1) {
		return String.fromCharCode('0x' + p1);
	}));
}
xover.cryptography.encodeMD5 = function (str) {
	/*
	 * A JavaScript implementation of the RSA Data Security, Inc. MD5 Message
	 * Digest Algorithm, as defined in RFC 1321.
	 * Copyright (C) Paul Johnston 1999 - 2000.
	 * Updated by Greg Holt 2000 - 2001.
	 * See http://pajhome.org.uk/site/legal.html for details.
	 */

	/*
	 * Convert a 32-bit number to a hex string with ls-byte first
	 */
	let hex_chr = "0123456789abcdef";
	function rhex(num) {
		str = "";
		for (let j = 0; j <= 3; j++)
			str += hex_chr.charAt((num >> (j * 8 + 4)) & 0x0F) +
				hex_chr.charAt((num >> (j * 8)) & 0x0F);
		return str;
	}

	/*
	 * Convert a string to a sequence of 16-word blocks, stored as an array.
	 * Append padding bits and the length, as described in the MD5 standard.
	 */
	function str2blks_MD5(str) {
		let i = 0
		let nblk = ((str.length + 8) >> 6) + 1
		let blks = new Array(nblk * 16)

		for (i = 0; i < nblk * 16; i++) blks[i] = 0
		for (i = 0; i < str.length; i++)
			blks[i >> 2] |= str.charCodeAt(i) << ((i % 4) * 8)

		blks[i >> 2] |= 0x80 << ((i % 4) * 8)
		blks[nblk * 16 - 2] = str.length * 8
		return blks
	}

	/*
	 * Add integers, wrapping at 2^32. This uses 16-bit operations internally 
	 * to work around bugs in some JS interpreters.
	 */
	function add(x, y) {
		let lsw = (x & 0xFFFF) + (y & 0xFFFF);
		let msw = (x >> 16) + (y >> 16) + (lsw >> 16);
		return (msw << 16) | (lsw & 0xFFFF);
	}

	/*
	 * Bitwise rotate a 32-bit number to the left
	 */
	function rol(num, cnt) {
		return (num << cnt) | (num >>> (32 - cnt));
	}

	/*
	 * These functions implement the basic operation for each round of the
	 * algorithm.
	 */
	function cmn(q, a, b, x, s, t) {
		return add(rol(add(add(a, q), add(x, t)), s), b);
	}
	function ff(a, b, c, d, x, s, t) {
		return cmn((b & c) | ((~b) & d), a, b, x, s, t);
	}
	function gg(a, b, c, d, x, s, t) {
		return cmn((b & d) | (c & (~d)), a, b, x, s, t);
	}
	function hh(a, b, c, d, x, s, t) {
		return cmn(b ^ c ^ d, a, b, x, s, t);
	}
	function ii(a, b, c, d, x, s, t) {
		return cmn(c ^ (b | (~d)), a, b, x, s, t);
	}

	x = str2blks_MD5(str);
	a = 1732584193;
	b = -271733879;
	c = -1732584194;
	d = 271733878;

	for (let i = 0; i < x.length; i += 16) {
		olda = a;
		oldb = b;
		oldc = c;
		oldd = d;

		a = ff(a, b, c, d, x[i + 0], 7, -680876936);
		d = ff(d, a, b, c, x[i + 1], 12, -389564586);
		c = ff(c, d, a, b, x[i + 2], 17, 606105819);
		b = ff(b, c, d, a, x[i + 3], 22, -1044525330);
		a = ff(a, b, c, d, x[i + 4], 7, -176418897);
		d = ff(d, a, b, c, x[i + 5], 12, 1200080426);
		c = ff(c, d, a, b, x[i + 6], 17, -1473231341);
		b = ff(b, c, d, a, x[i + 7], 22, -45705983);
		a = ff(a, b, c, d, x[i + 8], 7, 1770035416);
		d = ff(d, a, b, c, x[i + 9], 12, -1958414417);
		c = ff(c, d, a, b, x[i + 10], 17, -42063);
		b = ff(b, c, d, a, x[i + 11], 22, -1990404162);
		a = ff(a, b, c, d, x[i + 12], 7, 1804603682);
		d = ff(d, a, b, c, x[i + 13], 12, -40341101);
		c = ff(c, d, a, b, x[i + 14], 17, -1502002290);
		b = ff(b, c, d, a, x[i + 15], 22, 1236535329);

		a = gg(a, b, c, d, x[i + 1], 5, -165796510);
		d = gg(d, a, b, c, x[i + 6], 9, -1069501632);
		c = gg(c, d, a, b, x[i + 11], 14, 643717713);
		b = gg(b, c, d, a, x[i + 0], 20, -373897302);
		a = gg(a, b, c, d, x[i + 5], 5, -701558691);
		d = gg(d, a, b, c, x[i + 10], 9, 38016083);
		c = gg(c, d, a, b, x[i + 15], 14, -660478335);
		b = gg(b, c, d, a, x[i + 4], 20, -405537848);
		a = gg(a, b, c, d, x[i + 9], 5, 568446438);
		d = gg(d, a, b, c, x[i + 14], 9, -1019803690);
		c = gg(c, d, a, b, x[i + 3], 14, -187363961);
		b = gg(b, c, d, a, x[i + 8], 20, 1163531501);
		a = gg(a, b, c, d, x[i + 13], 5, -1444681467);
		d = gg(d, a, b, c, x[i + 2], 9, -51403784);
		c = gg(c, d, a, b, x[i + 7], 14, 1735328473);
		b = gg(b, c, d, a, x[i + 12], 20, -1926607734);

		a = hh(a, b, c, d, x[i + 5], 4, -378558);
		d = hh(d, a, b, c, x[i + 8], 11, -2022574463);
		c = hh(c, d, a, b, x[i + 11], 16, 1839030562);
		b = hh(b, c, d, a, x[i + 14], 23, -35309556);
		a = hh(a, b, c, d, x[i + 1], 4, -1530992060);
		d = hh(d, a, b, c, x[i + 4], 11, 1272893353);
		c = hh(c, d, a, b, x[i + 7], 16, -155497632);
		b = hh(b, c, d, a, x[i + 10], 23, -1094730640);
		a = hh(a, b, c, d, x[i + 13], 4, 681279174);
		d = hh(d, a, b, c, x[i + 0], 11, -358537222);
		c = hh(c, d, a, b, x[i + 3], 16, -722521979);
		b = hh(b, c, d, a, x[i + 6], 23, 76029189);
		a = hh(a, b, c, d, x[i + 9], 4, -640364487);
		d = hh(d, a, b, c, x[i + 12], 11, -421815835);
		c = hh(c, d, a, b, x[i + 15], 16, 530742520);
		b = hh(b, c, d, a, x[i + 2], 23, -995338651);

		a = ii(a, b, c, d, x[i + 0], 6, -198630844);
		d = ii(d, a, b, c, x[i + 7], 10, 1126891415);
		c = ii(c, d, a, b, x[i + 14], 15, -1416354905);
		b = ii(b, c, d, a, x[i + 5], 21, -57434055);
		a = ii(a, b, c, d, x[i + 12], 6, 1700485571);
		d = ii(d, a, b, c, x[i + 3], 10, -1894986606);
		c = ii(c, d, a, b, x[i + 10], 15, -1051523);
		b = ii(b, c, d, a, x[i + 1], 21, -2054922799);
		a = ii(a, b, c, d, x[i + 8], 6, 1873313359);
		d = ii(d, a, b, c, x[i + 15], 10, -30611744);
		c = ii(c, d, a, b, x[i + 6], 15, -1560198380);
		b = ii(b, c, d, a, x[i + 13], 21, 1309151649);
		a = ii(a, b, c, d, x[i + 4], 6, -145523070);
		d = ii(d, a, b, c, x[i + 11], 10, -1120210379);
		c = ii(c, d, a, b, x[i + 2], 15, 718787259);
		b = ii(b, c, d, a, x[i + 9], 21, -343485551);

		a = add(a, olda);
		b = add(b, oldb);
		c = add(c, oldc);
		d = add(d, oldd);
	}
	return rhex(a) + rhex(b) + rhex(c) + rhex(d);
}

Object.defineProperty(Array.prototype, 'coalesce', {
	value: function () {
		let args = this instanceof Array && this || arguments;
		for (let item of args) {
			if (item !== undefined && item !== null) {
				return item;
			}
		}
		return;
	},
	writable: true, enumerable: false, configurable: false
}
);

Object.defineProperty(Array.prototype, 'distinct', {
	value: function (fn) {
		let array = this;
		if (!fn && array.some(item => item && [Attr, Text].includes(item.constructor))) {
			fn = String
		}
		if (typeof (fn) == 'function') {
			array = array.map(fn)
		}
		return [... new Set(array)];
	},
	writable: true, enumerable: false, configurable: false
}
);

Object.defineProperty(Array.prototype, 'order', {
	value: function (direction = 'ASC') {
		return this.sort((a, b) => {
			const orderA = parseInt(a.value || a);
			const orderB = parseInt(b.value || b);
			return (direction || '').toUpperCase() == 'ASC' ? orderA - orderB : orderB - orderA;
		})
	},
	writable: true, enumerable: false, configurable: false
}
);

xover.components = {};
xover.custom = {};
xover.data = {};
xover.selectors = {};
xover.selectors.invalidXpath = new Set();
xover.stores = new Proxy({}, {
	get: function (self, key) {
		key = key || "#";
		if (typeof key !== 'string') return;
		let normalized = xover.normalizeKey(key);
		if (key in self) {
			return self[key];
		} else if (normalized in self) {
			return self[normalized];
		} else if (key[0] == '$') {
			return xover.stores[`#${key.split("$").pop()}`];
		} else if (key.indexOf('{$') != -1) {
			return null;
		} else if (key[0] == '#') {
			//let manifest_key = xover.manifest.getSourceKey(key);
			self[normalized] = self[normalized] || new xover.Store(xover.sources[key], { tag: key });
			return self[normalized];
		}
	},
	set: function (self, key, value) {
		if (typeof key !== 'string' || key[0] !== '#' && !(key in xover.stores)) {
			return Promise.reject(`Nombre de store inválido`);
		}

		let normalized = xover.normalizeKey(key);

		if (value && !(value instanceof xover.Store)) {
			if (value instanceof XMLDocument) {
				value = new xover.Store(value, { tag: key });
			} else {
				throw (new Error('Supplied store is not valid type'));
			}
		}

		self[normalized] = value;
		return self[normalized];
	},
	deleteProperty: function (self, key) {
		let exists = key in self
		let same = self[xover.site.seed] === self[key]
		if (exists) {
			delete self[key];
			delete xover.sources[key];
			//if (same && xover.site.position > 1) {
			//    history.back();
			//} /*else {
			//    xover.dom.refresh();
			//}*/
		}
		sessionStorage.removeItem(key);
		xover.storehouse.remove('sources', key);
		return exists && !(key in self)
	}, has: function (self, key) {
		return (key in self || key.toLowerCase() in self || key in xover.sources) || key in (xover.manifest.server || {});
	}
});

Object.defineProperty(Object.prototype, 'instanceOf', {
	enumerable: false,
	value: function (...constructors) {
		if (this == null) return false;
		if ("nodeType" in this && (this.ownerDocument || this).defaultView) {
			constructors = constructors.reduce((array, el) => {
				array.push((this.ownerDocument || this).defaultView[el.name] || el);
				array.push(top.window[el.name] || el);
				array.push(el);
				return array.distinct();
			}, []);
		}
		return constructors.some(constructor => {
			if (constructor == CustomElement) {
				return customElements.get(this.localName) || this.attributes && customElements.get(this.getAttribute("is"))
			} else if (typeof constructor === "function") {
				return this instanceof constructor || constructor.name && (this.constructor || {}).name == constructor.name;
			} else if (constructor && typeof constructor === "object" && "Node" in constructor) {
				// Check for constructor in a specific context (e.g., iframe)
				return this instanceof constructor.Node;
			}
			return false;
		})
	}
})

xover.data.binding = {};
xover.data.binding["max_subscribers"] = 30;
xover.data.binding.sources = {};
xover.data.binding.requests = {};
xover.data.titles = {};
xover.storehouse = new Proxy({
	config: {
		'files': { keyPath: "uid" }
		, 'sources': { autoIncrement: true }
	}
}, {
	get: function (self, key) {
		if (key in self) {
			return self[key];
		}
		return self.open(key);
	}
});

Object.defineProperty(xover.storehouse, 'files', {
	get: async function () {
		let store = await xover.storehouse.open('files', { keyPath: "uid" });
		let _add = store.add;
		store.add = function (files) {
			let _url;
			let _cached_ids = [];

			for (let file of files) {
				_url = window.URL.createObjectURL(file);
				let record = {}
				record.uid = _url;
				record.id = _url.substring(_url.lastIndexOf('/') + 1);
				record.extension = file.name.substring(file.name.lastIndexOf('.') + 1);
				record.saveAs = record.id;/*`${record.id}.${record.extension}`;*/
				record.file = file;
				_add(record);
				_cached_ids.push(record);
			}
			return _cached_ids;
		}
		return store;
	}
});

Object.defineProperty(xover.storehouse, 'sources', {
	get: async function () {
		const store = await xover.storehouse.open('sources');
		const _add = store.add;
		store.add = function (source, name = '', type) {
			if (source.constructor === {}.constructor) source = JSON.stringify(source);
			if (source instanceof Node) source = source.outerHTML || source.innerHTML || source.toString();
			let file = new File([`${source}`], name, {
				type: (type || "text/plain").split(",")[0],
			});
			let record = {
				file,
				name,
				type: file.type,
				lastModified: file.lastModified,
				headers
			};
			return _add(record);
		}
		const _put = store.put;
		store.put = function (source, key = '', type = source.type) {
			let file_name, name, headers;
			if (instanceOf.call(key, URL)) {
				file_name = key.href;
				name = key.hash || key.href;
				headers = [...(key.headers || [])];
			} else {
				file_name = key;
				name = key;
			}
			if (source.constructor === {}.constructor || source.constructor === [].constructor) source = JSON.stringify(source);
			if (source instanceof Node) source = source.outerHTML || source.innerHTML || source.toString();
			let file = new File([source], file_name, {
				type: (type || source?.type || "text/plain").split(",")[0]
			}
			);
			let record = {
				file,
				name: file_name,
				type: file.type,
				lastModified: file.lastModified,
				headers
			};
			return _put(record, name);
		}
		const _get = store.get;
		store.get = async function (key = '') {
			if (instanceOf.call(key, URL)) {
				let records = await store.openCursor(key);
				if (!records.length) return null;
				if (records.length == 1) return records[0][1];
				return records;
			} else if (instanceOf.call(key, Request)) {
				let records;/*TODO: Revisar este cambio de la IA*/
				// Store tags are the keys used by Store.save(); try them before the URL cache.
				const candidates = [key.tag, ...(key.tags || []), key.url?.hash || undefined, key.url].filter(value => value != null);
				for (const candidate of candidates) {
					records = await store.get(candidate);
					if (records) break;
				}
				return records;
			} else {
				// Tags may include non-key objects. They are not IndexedDB cache entries.
				try { indexedDB.cmp(key, key); }
				catch (error) {
					if (error.name === 'DataError') return null;
					throw error;
				}
				let record = await _get(key);
				if (record?.file) {
					// Inject metadata for easier usage
					record.file.headers = new Headers(record.headers || {});
					record.file.name = record.name;
					record.file.type = record.type;
					record.file.lastModified = record.lastModified;
				}
				return record?.file || null;
			}
		}
		return store;
	}
});

Object.defineProperties(xover.storehouse, {
	read: {
		value: async function (store_name, key) {
			let store = await this[store_name];
			let record = await store.get(key);
			let body = record ? await record.body : undefined;

			if (body instanceof Document && record) {
				body.url = xover.URL(record.name)
				body.lastModifiedDate = record.lastModified;
			}

			return body
		}
	},
	remove: {
		value: async function (store_name, key) {
			let store = await this[store_name];
			return store.delete(key);
		}
	},
	write: {
		value: async function (store_name, key, content, type) {
			let store = await this[store_name];
			if (!(content instanceof File)) {
				content = File.from(content, key, {
					type,
					lastModified: Date.now()
				});
			}

			return store.put(content, key);
		}
	},
	open: {
		value: function (key, config = { autoIncrement: true }, method = 'readwrite') {
			return new Promise(async (resolve, reject) => {
				let stores = Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(xover.storehouse)).filter(([prop, func]) => func["get"] || func["enumerable"]));
				//let storehouse = await indexedDB.stores().then(stores => stores.find(db => db.name == 'xover.storehouse'));
				let connection = indexedDB.open('xover.storehouse', 4);
				let handler = function (event) {
					let store = event.target.result.transaction([key], method).objectStore(key);
					store.add = function (...args) {
						return new Promise((resolve, reject) => {
							let request = IDBObjectStore.prototype.add.apply(store, args);

							request.onerror = function (event) {
								reject(request.result);
							};

							request.onsuccess = function (event) {
								resolve(request.result);
							};
						});
					}
					store.get = function (...args) {
						return new Promise((resolve, reject) => {
							let request = IDBObjectStore.prototype.get.apply(store, args);

							request.onerror = function (event) {
								reject(request.result);
							};

							request.onsuccess = function (event) {
								resolve(request.result);
							};
						});
					}
					store.put = function (...args) {
						return new Promise((resolve, reject) => {
							let request = IDBObjectStore.prototype.put.apply(store, args);

							request.onerror = function (event) {
								reject(request.result);
							};

							request.onsuccess = function (event) {
								resolve(request.result);
							};
						});
					}
					store.delete = function (...args) {
						return new Promise((resolve, reject) => {
							let request = IDBObjectStore.prototype.delete.apply(store, args);

							request.onerror = function (event) {
								reject(request.result);
							};

							request.onsuccess = function (event) {
								resolve(request.result);
							};
						});
					}
					store.openCursor = function (query) {
						return new Promise((resolve, reject) => {
							let args;
							if (!query) {
								args = [];
							} else if (typeof query === 'string') {
								args = [query];
								query = null;
							} else if (query.hash) {
								args = [query.hash];
							} else {
								args = [];
							}
							let request = IDBObjectStore.prototype.openCursor.apply(store, args);
							let records = [];
							request.onerror = function (event) {
								reject(event.target.result);
							};

							request.onsuccess = async function (event) {
								let cursor = event.target.result;
								if (cursor) {
									let record;
									if (!query) {
										record = await store.get(cursor.key);
									} else {
										const { value: file } = cursor;
										if (new xover.URL(file.name).matches(query)) {
											record = await store.get(cursor.key);
										}
									}
									if (record) {
										record.key = cursor.key;
										records.push([cursor.key, record]);
									}
									cursor.continue();
									return;
								}
								resolve(records);
							};
						});
					}
					return store;
				}
				connection.onsuccess = function (event) { resolve(handler(event)) };
				connection.onerror = function (event) { reject(event) };
				connection.onupgradeneeded = function (event) {
					let db = event.target.result;
					Object.entries(Object.getOwnPropertyDescriptors(stores)).filter(([prop, description]) => description.value.get).map(([store_name]) => {
						if (!Array.from(db.objectStoreNames).includes(store_name)) {
							db.createObjectStore(store_name, xover.storehouse.config[store_name]);//autoIncrement: true
						}
					});
				};
			})
		}
	}
})

xover.dom = {};
xover.dom.history = [];
xover.dom.intervals = new Proxy({}, {
	get: function (self, key) {
		return self[key];
	},
	set: function (self, key, input) {
		self[key] = input;
		return self[key];
	},
	deleteProperty: function (self, key) {
		if (key in self) {
			window.clearInterval(self[key]);
			delete self[key];
		}
	}
})

xover.dom.controls = {};
xover.dom.updateTitle = function (input) {
	let document_title = (input || document.title).match(/([^\(]+)(.*)/);
	let [, title, environment] = (document_title || [, "", ""]);
	document.title = title.replace(/\s+$/, '') + (` (${xover.session.store_id && xover.session.store_id != 'main' ? xover.session.store_id : 'v.'} ${xover.session.version || ""})`).replace(/\((v\.)?\s+\)|\s+(?=\))/g, '');
}

xover.delay = function (ms) {
	return ms ? new Promise(resolve => setTimeout(() => resolve(true), ms)) : Promise.resolve(true);
}

xover.init = async function () {
	let progress_renders = [];
	this.init.initializing = this.init.initializing || xover.delay(1).then(async () => {
		try {
			await xover.modernize();
			xover.dom.Observer();
			if (document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
			const deferred = [];
			for (const link of document.querySelectorAll('link[rel~="xover-startup"][href]')) {
				const href = link.getAttribute('href').trim();
				if (!href) continue;
				const failed = error => console.error('Failed to initialize startup link:', href, error);
				const ready = (async () => {
					const source = xover.sources[href];
					if (source && !source.documentElement) {
						source.url.settings.resumable = false;
						await source.ready;
					}
					return source;
				})().catch(failed);
				const apply = async () => {
					const source = await ready;
					const target = document.getElementById(link.target);
					if (target && source?.documentElement) await xover.dom.combine(target, source.documentElement.cloneNode(true));
				};
				if (link.hasAttribute('async')) void apply().catch(failed);
				else if (link.hasAttribute('defer')) deferred.push(() => apply().catch(failed));
				else await apply().catch(failed);
			}
			for (const apply of deferred) await apply();
			await xover.manifest.init();
			Object.assign(xover.spaces, xover.manifest.spaces);
			if (history.state) delete history.state.active;
			xover.site.seed = (history.state || {}).seed || top.location.hash || '#';
			this.init.status = 'manifest-ready';
			window.dispatchEvent(new xover.listener.Event('xover-initializing', { progress_renders }, this));
			//await xover.stores.restore();
			let wait_for_start = async function (request, ready) {
				let attempting = request && request.attempting;
				if (attempting) await attempting;
				if (request && request.state === "suspended" && request.settings.resumable === false) return request;
				return await ready;
			}
			let start = async function (href) {
				if (href.constructor === {}.constructor) {
					let item_settings = href["@settings"] && href["@settings"].constructor === {}.constructor
						? href["@settings"]
						: {};
					let resumable = Object.hasOwn(item_settings, "resumable")
						? item_settings.resumable
						: false;
					let item = Object.assign({}, href, {
						"@settings": Object.assign({}, item_settings, { resumable })
					});
					let request = new xover.Request(item);
					request.settings.resumable = resumable;
					let ready = request.fetch();
					return wait_for_start(request, ready);
				} else {
					let source = xover.sources[href];
					if (source.url) source.url.settings.resumable = false;
					let ready = source.ready;
					let request = source.request;
					if (request) request.settings.resumable = false;
					await wait_for_start(request, ready);
					if (href.startsWith("#")) {
						return xover.stores[href].render();
					}
					return source;
				}
			}
			xover.init.started = (async function () {
				let results = [];
				for (let href of xover.manifest.start) {
					try {
						results.push({ status: "fulfilled", value: await start(href) });
					} catch (reason) {
						console.error('Failed to initialize manifest.start entry:', href, reason);
						results.push({ status: "rejected", reason });
					}
				}
				return results;
			})();
			await xover.init.started;

			//xover.session.cache_name = typeof (caches) != 'undefined' && (await caches.keys()).find(cache => cache.match(new RegExp(`^${location.hostname}_`))) || ""; //causes troubles at firefox
			xover.dom.updateTitle();
			// Finish the initial DOM pass before signalling initialization.  A pageshow
			// can otherwise start a second pass while these sections are still merging.
			await xover.site.sections.render();

			return Promise.resolve();
		} catch (e) {
			return Promise.reject(e)
		}
	}).catch(e => {
		this.init.status = 'error';
		window.dispatchEvent(new CustomEvent('xover-initialization-error', { detail: e }));
		console.error(e);
		throw e;
	}).finally(async () => {
		// Retain the rejected initialization promise; do not announce success on failure.
		if (this.init.status === 'error') return;
		this.init.initializing = 'done';
		progress_renders = await progress_renders || [];
		window.dispatchEvent(new xover.listener.Event(`xover-initialized`, { progress_renders }, this));
		progress_renders instanceof Array && await Promise.all(progress_renders).then(item => item.remove());
	});
	return this.init.initializing;
}

Object.defineProperty(xover, 'ready', {
	enumerable: false,
	get: async function () {
		if (xover.init.status != 'manifest-ready') {
			await xover.init();
		}
		return this.init.status == 'manifest-ready';
	}
})

xover.dom.Observer = function (target_node = window.document) {
	const config = { characterData: true, attributeOldValue: true, childList: true, subtree: true }; /*attributeFilter: ["xo-source", "xo-stylesheet", "xo-slot", "xo-suspense", "xo-schedule", "xo-static", "xo-stop", "xo-site", "xo-id", "class"], */

	const intersection_observer = new IntersectionObserver(entries => {
		entries.forEach(entry => {
			entry.target.isIntersecting = entry.isIntersecting;
			if (entry.isIntersecting) {
				let event = new xover.listener.Event('intersect', { document: target_node, srcElement: entry.target }, entry.target);
				window.dispatchEvent(event);
			}
		});
	}, {
		root: null, // The element that is used as the viewport
		rootMargin: '0px', // Margin around the root
		threshold: 0, // Percentage of the element's visibility to trigger the callback
	});

	const elementsToObserve = target_node.querySelectorAll('[xo-suspense*="Intersect"]');
	elementsToObserve.forEach(element => {
		intersection_observer.observe(element);
	});
	const updateSections = function (render = false) {
		let node_set = [...this.querySelectorAll(`[xo-source],[xo-stylesheet],[xo-store],[xo-scope]`)].filter(xover.references.isSection)
		for (const el of [...xover.sections].filter(el => !el.checkVisibility())) {
			xover.sections.delete(el);
		}
		for (const el of [...node_set].filter(el => !xover.sections.has(el) && el.checkVisibility())) {
			xover.sections.add(el);
			el.shadowRoot && xover.dom.Observer(el.shadowRoot);
			render && el.render()
		}
	}

	const document = (target_node.ownerDocument || target_node);
	const observer = new MutationObserver((mutationsList, observer) => {
		xover.waitFor?.resumeDOM?.();
		if ([DragEvent].includes((event || {}).constructor)) return;
		let url = document.url;
		for (let [, handlers] of xover.listener.get('intersect') || []) {
			for (let [selector, fn] of handlers) {
				for (let el of document.querySelectorAll(selector)) {
					intersection_observer.observe(el)
				}
			}
		}
		//if ([MouseEvent, TransitionEvent].includes((event || {}).constructor)) return; // Should these events be skipped? 
		let active_element = event && event.srcElement instanceof Element && event.srcElement || window.document.activeElement;
		for (let [, handlers] of xover.listener.get('mutate') || []) {
			for (let [selector, fn] of handlers) {
				if (typeof document.matches === 'function' && document.matches(selector)) {
					let mutation_event = new xover.listener.Event('mutate', { document, srcElement: active_element, mutations: mutationsList }, document);
					window.dispatchEvent(mutation_event);
					mutationsList = (mutation_event.detail || {}).hasOwnProperty("returnValue") ? new Map(mutation_event.detail.returnValue) : mutationsList;
				}
			}
		}
		let mutations = new MutationSet(...mutationsList)
		mutations = mutations.consolidate();
		for (let param of mutations.listeners) {
			for (let section of xover.site.sections) {
				let stylesheet = section.stylesheet;
				if (!stylesheet) continue;
				if (stylesheet.contains(param)) {
					section.render()
				}
			}
		}
		if (!mutations.size) return;
		//for (let section of mutationsList.filter(mutation =>
		//    mutation.type == 'attributes' && ["xo-source", "xo-stylesheet"].includes(mutation.attributeName)
		//    || mutation.type === 'childList' && !mutation.addedNodes.length && !mutation.removedNodes.length && target.matches(`[xo-source],[xo-stylesheet],[xo-store]`)
		//    || mutation.type == 'attributes' && mutation.target.getAttributeNode("xo-stylesheet") && mutation.target.stylesheet.selectFirst(`//xsl:stylesheet/xsl:param/@name[.="${mutation.attributeName}"]`)
		//).map(mutation => mutation.target.closest(`[xo-source],[xo-stylesheet],[xo-store]`)).distinct()) {
		//    section.render()
		//}
		////let listeners = [...xover.listener].filter(([event, map]) => ['mutation', 'change', 'remove', 'input', 'append', 'appendTo', 'reallocate'].includes(event));
		////mutationsList.filter(mutation => {
		////    let target = mutation.target;
		////    let attr = mutation.type == 'attributes' ? target.getAttributeNodeNS(mutation.attributeNamespace, mutation.attributeName) : undefined;
		////    listeners.map(([event, [[, [[key, fn]]]]]) => key).some(key => attr ? (attr).matches(key) : target.matches(key))
		////})
		////if (window.document.designMode !== 'on') return;
		//observer.disconnect();
		if (mutations.size > 100) {
			mutations.clear()
		}
		for (const [target, mutation] of mutations) {
			for (let [attr, oldValue] of Object.values((mutation.attributes || {})[""] || {})) {
				window.dispatchEvent(new xover.listener.Event('change', { target, value: attr.value, old: oldValue, parentNode: (attr.parentNode || target) }, attr));
				if (attr.name === "shadowrootmode") {
					if (target.shadowMode && !["open", "closed"].includes(attr.value)) {
						const initialChildNodes = target.initialChildNodes || target.shadowRoot.childNodes;
						target.replaceWith(target.cloneNode(true));
						target.replaceContent(...initialChildNodes)
					} else {
						target.encapsulate({ mode: target.getAttribute("shadowrootmode") });
						if (target.shadowRoot && target.checkVisibility()) {
							if (!target.adoptedStyleSheets || !target.adoptedStyleSheets.cssRules.length) {
								target.adoptStylesheets().then(() => {
									target.shadowRoot.adoptedStyleSheets = [xover.utils.cloneStylesheet(target.adoptedStyleSheets)];
								})
							} else {
								target.shadowRoot.adoptedStyleSheets = [xover.utils.cloneStylesheet(target.adoptedStyleSheets)];
							}
						}
					}
				}
			}
			if (mutation.removedNodes.length && mutation.addedNodes.length) {
				let replace_event = new xover.listener.Event('replaceChildren', { addedNodes: mutation.addedNodes, removedNodes: mutation.removedNodes }, target);
				window.dispatchEvent(replace_event);
			}
			if (xover.listener.has('reallocate')) {
				for (let node of [...mutation.reallocatedNodes].filter(node => node instanceof Element && ![HTMLStyleElement, HTMLScriptElement, HTMLSlotElement].includes(node.constructor))) {/*nodes that were actually reallocated*/
					let remove_event = new xover.listener.Event('reallocate', { nextSibling: node.formerNextSibling, previousSibling: node.formerPreviousSibling, parentNode: target }, node);
					window.dispatchEvent(remove_event);
					if (remove_event.defaultPrevented) target.insertBefore(node, node.formerNextSibling);
				}
			}
			if (xover.listener.has('removeFrom')) {
				if (mutation.removedNodes.length) {
					let node_event = new xover.listener.Event('removeFrom', { srcElement: active_element, removedNodes: mutation.removedNodes }, target);
					window.dispatchEvent(node_event);
					if (node_event.defaultPrevented) mutation.removedNodes.splice(0);
				}
			}
			if (xover.listener.has('remove')) {
				for (let node of mutation.removedNodes) {
					if (mutation.addedNodes.length
						|| node.isConnected//target.contains(node)
						|| node instanceof Element && [HTMLStyleElement, HTMLScriptElement, HTMLSlotElement].includes(node.constructor)
					) {
						continue
					};
					node.formerParentNode = target;
					let remove_event = new xover.listener.Event('remove', { nextSibling: mutation.nextSibling, previousSibling: mutation.previousSibling, parentNode: target }, node);
					window.dispatchEvent(remove_event);
					if (target.contains(node)) continue;
					if (remove_event.defaultPrevented) target.insertBefore(node, node.formerNextSibling);
				}
			}
			if (xover.listener.has('appendTo') && mutation.addedNodes.length) {
				let node_event = new xover.listener.Event('appendTo', { srcElement: active_element, addedNodes: mutation.addedNodes }, target);
				window.dispatchEvent(node_event);
				if (node_event.defaultPrevented) mutation.addedNodes.splice(0);
				if (target.nodeType === Node.ELEMENT_NODE && target.getAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "nil") && (target.firstElementChild || target.textContent)) {
					target.removeAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "nil");
				}
			}
			for (let node of mutation.addedNodes) {
				if (!target.contains(node)
					|| node instanceof Element && [HTMLStyleElement, HTMLScriptElement, HTMLSlotElement].includes(node.constructor)) {
					//mutation.addedNodes.delete(node);
					continue;
				}
				if (xover.listener.has('append')) {
					let append_event = new xover.listener.Event('append', { target }, node);
					window.dispatchEvent(append_event);
					if (!target.contains(node)) continue;
					const elementsToObserve = typeof (node.querySelectorAll) == 'function' && node.querySelectorAll('[xo-suspense*="Intersect"]') || [];
					elementsToObserve.forEach(element => {
						intersection_observer.observe(element);
					});
				}
				//dependants = [...node.querySelectorAll('[xo-source],[xo-stylesheet],[xo-store]')];
				if (xover.references.isSection(node) && !mutation.removedNodes.filter(el => el.isEqualNode(node))) {
					node.render();
				}
				if (xover.init.status == 'manifest-ready' && node instanceof Element) {
					xover.init.customComponents(node);
				}
				updateSections.call(node, true);
				//if (target.hasAttribute("xo-source") && node.hasAttribute("xo-source")) dependants = dependants.concat([node]);
				//&& `[${target.getAttribute("xo-source") || ''}].[${target.getAttribute("xo-stylesheet") || ''}]` != `[${node.getAttribute("xo-source") || ''}].[${node.getAttribute("xo-stylesheet") || ''}]` && /*!node.context && */node.matches('[xo-source],[xo-stylesheet],[xo-store]')) dependants = dependants.concat([node]);
				//dependants.forEach(el => el.render());
			}
		}
		////for (let option of target_node.querySelectorAll("input:checked:not([checked]),[checked]:not(:checked)")) {
		////    option.checked = !!option.getAttributeNode("checked")
		////}
		updateSections.call(target_node);
		//for (let section of [...mutations].filter(([node, mutations]) => //TODO: Check if this is needed
		//    !mutations.addedNodes.length && !mutations.removedNodes.length && !(mutations.attributes || {})[""] && node.matches(`[xo-source],[xo-stylesheet],[xo-store]`)
		//    || mutations.attributes && ["xo-source", "xo-stylesheet"].some(attribute => ((mutations.attributes || {})[""] || {}).hasOwnProperty(attribute))
		//    || node.stylesheet instanceof Document && node.stylesheet.selectNodes(`//xsl:stylesheet/xsl:param/@name`).some(attribute => ((mutations.attributes || {})[""] || {}).hasOwnProperty(attribute))
		//).map(([node]) => node.closest(`[xo-source],[xo-stylesheet],[xo-store]`)).distinct()) {
		//    section && section.render()
		//}
		////observer.observe(target_node, config);

		return;
		for (const mutation of mutationsList) {
			if (mutation.type == 'childList' && mutation.addedNodes.length && [...mutation.addedNodes].every((node, ix) => node.isEqualNode(mutation.removedNodes[ix]))) continue;
			//if (mutation.type == 'attributes' && mutation.target.getAttribute(mutation.attributeName) == mutation.oldValue) continue;
			let target = mutation.target;
			//for (let el of [...target.parentNode.querySelectorAll("[checked]:not(:checked)")]) { el.checked = true };
			let attr;
			if (mutation.attributeName && mutation.type == 'attributes') {
				attr = target.getAttributeNodeNS(mutation.attributeNamespace, mutation.attributeName);
			}
			if (attr && ['xo-working'].includes(attr.nodeName)) {
				continue;
			}
			for (let node of [...mutation.addedNodes].concat(target)) {
				if (node.closest("[xo-id]")) {
					let observer_node = node.selectFirst(`ancestor-or-self::*[@xo-id][last()]`);
					let observer_config = { characterData: true, attributes: true, childList: true, subtree: true }
					observer_node.observer = observer_node.observer || new MutationObserver((mutationsList) => {
						for (const mutation of mutationsList) {
							let target = mutation.target;
							let target_element = mutation.target.closest('*');
							//await xover.delay(100); /*Added to wait for all changes to apply*/
							let xo_id = target_element.getAttribute("xo-id");
							if (xo_id) {
								for (let synced_node of [...window.document.querySelectorAll(`[xo-id="${xo_id}"]`)].filter(el => el !== target_element && !el.isEqualNode(target_element))) {
									target_element.observer && target_element.observer.disconnect();
									xover.xml.combine(synced_node, target_element.cloneNode(true))
									target_element.observer && target_element.observer.observe(target_element, observer_config);
								}
							}
						}
					});
					observer_node.observer.observe(observer_node, observer_config);
				}
			}
			if (![...xover.listener].filter(([event, map]) => ['mutate', 'change', 'remove', 'input', 'append', 'appendTo', 'removeFrom', 'reallocate'].includes(event)).reduce((array, [event, map]) => { array.push(...Array.from(map, ([key, [[predicate, fn]]]) => [event, predicate])); return array }, []).some(([event, key]) => event == 'change' && attr && (attr).matches(key) || event == 'append' && [...mutation.addedNodes].some(node => node.matches(key)) || event == 'remove' && [...mutation.removedNodes].some(node => node.matches(key)) || event == 'appendTo' && target.matches(key) || event == 'appendFrom' && target.matches(key))) continue; /*test if there is any listener that would be triggered*/
			attr && window.dispatchEvent(new xover.listener.Event('change', { target, value: attr.value, old: mutation.oldValue }, attr));
			window.dispatchEvent(new xover.listener.Event('mutate', { target }, target));
			if (mutation.addedNodes.length) {
				window.dispatchEvent(new xover.listener.Event('appendTo', { addedNodes: mutation.addedNodes }, target));
			}

			for (let node of [...mutation.removedNodes].filter(node => node instanceof Element && ![HTMLStyleElement, HTMLScriptElement, HTMLSlotElement].includes(node.constructor))) {/*nodes that were actually reallocated*/
				if (target.contains(node)) {
					window.dispatchEvent(new xover.listener.Event('reallocate', { nextSibling: mutation.nextSibling, previousSibling: mutation.previousSibling, parentNode: target }, node));
				} else {
					observer.disconnect();
					node.formerParentNode = target;
					let remove_event = new xover.listener.Event('remove', { nextSibling: mutation.nextSibling, previousSibling: mutation.previousSibling, parentNode: target }, node);
					window.dispatchEvent(remove_event);
					if (remove_event.defaultPrevented) target.insertBefore(node, mutation.nextSibling);
					observer.observe(target_node, config);
				}
			}
			for (let node of [...mutation.addedNodes].filter(node => node instanceof Element && ![HTMLStyleElement, HTMLScriptElement, HTMLSlotElement].includes(node.constructor))) {
				window.dispatchEvent(new xover.listener.Event('append', { target }, node));
				const elementsToObserve = node.querySelectorAll('[xo-suspense*="Intersect"]');
				elementsToObserve.forEach(element => {
					intersection_observer.observe(element);
				});
				//dependants = [...node.querySelectorAll('[xo-source],[xo-stylesheet],[xo-store]')];
				//if (!node.context && node.matches('[xo-source],[xo-stylesheet],[xo-store]')) dependants = dependants.concat([node]);
				//dependants.forEach(el => el.render());
			}
		}
	});
	observer.observe(target_node, config);
	updateSections.call(target_node);
	if (xover.init.status == 'manifest-ready') {
		xover.init.customComponents(target_node);
	}
}

xover.init.dom = async function () {
	await xover.ready;
	for (const iframe of [...document.querySelectorAll("iframe:not([src])")]) {
		let el = iframe.firstChild;
		if (!(el instanceof Text)) continue;
		let url = xover.dom.getGeneratedPageURL({
			html: el.textContent
		});
		iframe.src = url;
		el.remove();
		//TODO: Implementar como método para obtener contenido del archivo
		//file = await fetch(url).then(r => r.blob()).then(blobFile => new File([blobFile], "fileNameGoesHere", { type: blobFile.type }))
		//await file.text()
		//var reader = new FileReader();
		//reader.readAsText(file, "UTF-8");
		//reader.onload = function (evt) {
		//    console.log(evt.target.result);
		//}
	}
	await xover.init.customComponents();
	await xover.init.behaviors.call(document);
}

xover.behaviors = xover.behaviors || new Map();

xover.component = xover.component || {};

xover.component.extend = function (target, methods) {
	for (const [name, descriptor] of Object.entries(methods)) {
		if (typeof descriptor === 'function') {
			Object.defineProperty(target, name, {
				value: descriptor,
				writable: true,
				configurable: true,
				enumerable: false
			});
		}
		else if (typeof descriptor === 'object') {
			const current_descriptor = Object.getOwnPropertyDescriptor(target, name) || {};

			Object.defineProperty(target, name, {
				get: descriptor.get || current_descriptor.get,

				set: descriptor.set ? function (input, ...args) {
					const privateName = "_" + name;
					const stackName = "__xover_setting_stack";

					this[stackName] ??= new Set();

					// Si el mismo setter intenta volver a entrar, no ejecutar otra vez el setter del usuario.
					if (this[stackName].has(name)) {
						this[privateName] = input;
						return;
					}

					this[stackName].add(name);

					try {
						let return_value = descriptor.set.call(this, input, ...args);

						if (return_value === false) return;

						input = return_value !== undefined ? return_value : input;
						this[privateName] = input;
					}
					finally {
						this[stackName].delete(name);
					}
				} : current_descriptor.set,

				configurable: true,
				enumerable: false
			});
		}
	}
};

xover.component.applyScripts = async function (host, root) {
	const constructor = {
		host,

		extend(methods) {
			xover.component.extend(host, methods);
		}
	};

	const scripts = [
		...(root.matches?.("script") ? [root] : []),
		...(root.querySelectorAll?.("script") || [])
	];

	for (const script of scripts.filter(script => script.textContent)) {
		new Function(
			"constructor",
			` const self = constructor.host;
				const parts = self.parts || {};

				${script.textContent}
			`
		).call(host, constructor);

		script.remove();
	}

	if (typeof host.init === "function") {
		await host.init(root);
	}
};

xover.behavior = function (name, sourceName = name) {
	xover.behaviors.set(name, sourceName);
};

xover.init.behaviors = async function () {
	let target = this;
	const nodes = [];

	if (target.nodeType === Node.ELEMENT_NODE && target.hasAttribute('is')) {
		nodes.push(target);
	}

	nodes.push(...(target.querySelectorAll?.('[is]') || []));

	for (const node of nodes) {
		const names = String(node.getAttribute('is') || '')
			.split(/\s+/)
			.filter(Boolean);

		node.__xover_behaviors ??= {};

		for (const name of names) {
			if (node.__xover_behaviors[name]) continue;

			//// Si existe como customElement real, no lo trates como behavior.
			//if (customElements.get(name)) continue;

			const source = xover.behaviors.get(name) || xover.sources[name];
			if (!source) continue;
			xover.behaviors.set(name, source)

			node.__xover_behaviors[name] = {
				name,
				source,
				disconnect() {
					if (typeof node.disconnectedCallback === 'function') {
						node.disconnectedCallback();
					}
				}
			};

			await source.ready;

			try {
				await xover.dom.applyScripts.call(
					node,
					[...source.globals?.cloneNode(true).children || []]
				);
			} catch (e) {
				console.error(e)
			}

			const template = source.cloneNode(true).documentElement;
			if (!template) continue;

			template.applyAttributes?.(node.attributes);

			//await xover.dom.combine(node, template);

			const content = node.shadowRoot || node;

			await xover.component.applyScripts(node, template.content || template);
		}
	}
};

xover.init.customComponents = async function (target = document) {
	const descendants = target instanceof Node && typeof target.selectNodes === 'function'
		? target.selectNodes(`.//html:*[contains(name(),"-")]`)
		: [];
	let custom_components = new Set([
		...(target instanceof Element && target.localName.includes('-') ? [target] : []),
		...descendants
	].map(el => el.localName));
	//let behaviors = new Set(target.select(`.//html:*[@is]`).map(el => el.getAttribute("is")));
	function cloneStylesheet(sharedStylesheet) {
		const clonedStylesheet = new CSSStyleSheet();
		clonedStylesheet.replaceSync([...sharedStylesheet.cssRules].map(rule => rule.cssText).join(''));
		return clonedStylesheet;
	}

	const source_keys = Object.keys(xover.manifest.sources);
	const component_names = new Set(source_keys.filter(el => el.match(/^[a-zA-Z][^\\.\\/]*-[^\\.\\/]*$/)));
	const component_patterns = source_keys
		.filter(key => /^\^[a-z][a-z0-9._]*-/i.test(key))
		.map(key => new RegExp(key, 'i'));
	const nodes = [
		...custom_components
		//...behaviors
	];
	for (const component_name of nodes) {
		if (customElements.get(component_name)) continue;
		const matches_source = Object.hasOwn(xover.manifest.sources, component_name)
			|| component_patterns.some(pattern => pattern.test(component_name));
		if (matches_source && typeof xover.manifest.sources[component_name] === 'string') {
			component_names.add(component_name);
		}
	}

	for (let component_name of component_names) {
		//let component_name = component.nodeName.toLowerCase();
		if (customElements.get(component_name)) continue;
		let class_name = component_name.replace(/-/g, '_');
		let [extension_name, ...file_name] = component_name.split(/-/g);
		file_name = file_name.join('-');
		xover.manifest.sources[component_name] = xover.manifest.sources[component_name] || [`${file_name}.${extension_name}`, `${file_name}.xsl`, `${file_name}.html`];
		if (typeof (xover.manifest.sources[component_name]) !== 'string') continue;
		eval(`
            class ${class_name} extends HTMLElement {
                #adoptedStyleSheets = new CSSStyleSheet();
                #initialChildNodes = document.createDocumentFragment();
                #defaultSlotNodes = [];
                #statusNodes = document.createDocumentFragment();
                #parts = {};
                #template = xover.sources["${component_name}"];
                #template_observer = null;
                #shadowRootObserver = null;
                #initialChildNodesObserver = null;
                #observer = null;
                #inert = undefined;
                #composing = undefined;
                constructor() {
                    super();
                    this.template.ready;
                    this.#initialChildNodes.append(...this.childNodes);
                    this.#statusNodes.append(...this.#initialChildNodes.querySelectorAll(':scope > [role=status]:not([slot])'))
                }

                async adoptStylesheets(...sources) {
                    const stylesheets = [];
                    const parent_stylesheets = [...this.ownerDocument.querySelectorAll(\`link[rel="stylesheet"]\`)].map(el => xover.URL(el.href));
                    !sources.length && (this.getAttribute("shadowrootmode") || this.#template.documentElement.getAttribute("shadowrootmode"))=='open' && sources.push('*');
                    for (const source of sources) {
                        let href = source.nodeType == Node.ELEMENT_NODE ? source.getAttribute("adopt") : source || {};
                        if (href == '*') {
                            stylesheets.push(...parent_stylesheets.map(stylesheet => stylesheet.href));
                        } else if (typeof(href) === 'string') {
                            stylesheets.push(parent_stylesheets.find(url => url.href.indexOf(href) != -1) || href)
                        } else if (href.nodeType == Node.ELEMENT_NODE) {
                            stylesheets.push(href.getAttribute("href"))
                        } else {
                            console.warn('XOver: unsupported stylesheet source', { nodeType: href?.nodeType });
                        }
                    }
                    let combinedCSS = '';
                    for (let stylesheet of stylesheets.flat()) {
                        try {
                            const response = xover.sources[stylesheet];
                            response.settings["mode"] = 'no-cors'
                            await response.ready;
                            const css = response.firstChild.textContent;
                            combinedCSS += css + '\\n';
                        } catch (response) {
                            if (!(instanceOf.call(response, Response) && !response.ok)) {
                                console.error('Error loading stylesheet:', stylesheet.href || stylesheet, response);
                            }
                        }
                    }
					if (!combinedCSS && this.shadowRoot) {
						combinedCSS = [...this.ownerDocument.styleSheets].flatMap(stylesheet => {
							try {
								return [...stylesheet.cssRules].map(rule => rule.cssText);
							} catch (e) {
								return [];
							}
						}).join('\\n');
					}
					if (combinedCSS) {
						this.#adoptedStyleSheets.replaceSync(combinedCSS);
						if (this.shadowRoot && this.checkVisibility()) {
							this.shadowRoot.adoptedStyleSheets = [cloneStylesheet(this.#adoptedStyleSheets)];
						}
					}
                }
                
                attachShadow(options) {
                    const shadowRoot = super.attachShadow(options);
                    if (!this.#adoptedStyleSheets.cssRules.length) {
                        this.adoptStylesheets('*').then(() => {
                            if (this.#adoptedStyleSheets.cssRules.length) {
                                shadowRoot.adoptedStyleSheets = [cloneStylesheet(this.#adoptedStyleSheets)];
                            }
                        });
                    } else if (this.checkVisibility()) {
                        shadowRoot.adoptedStyleSheets =  [cloneStylesheet(this.#adoptedStyleSheets)];
                    }
                    let self = this;
                    this.#shadowRootObserver = this.#shadowRootObserver || new MutationObserver(async (mutations, observer) => {
                        for (const mutation of mutations) {
                            if (mutation.addedNodes.length && mutation.target.hasChildNodes() && instanceOf.call(mutation.target, ShadowRoot)) {
                                return self.updateSlotContent(mutation.target);
                            }
                        }
                    })
                    this.#shadowRootObserver.observe(shadowRoot, { childList: true });
                    //this.append(...this.initialChildNodes); //Move to updateSlot
                    return shadowRoot;
                }

                async compose() {
                    try {
                        if (this.#inert || this.#composing || !this.parentNode) return this;
                        this.#composing = true;
                        let template_document = await this.template.ready;
                        await xover.dom.applyScripts.call(this, template_document.globals.cloneNode(true).childNodes);
                        let template = template_document.cloneNode(true).documentElement;
                        if (!instanceOf.call(template, Node)) {
                            return Promise.reject("Invalid template content")
                        }
                        template.applyAttributes(this.attributes);
                        if ([...template.attributes].some(attr => attr.name.slice(0, 10) == "shadowroot")) {
                            await this.adoptStylesheets(...(template.content || template).querySelectorAll("style[adopt],style[href]"));
                        }
                        //await xover.signal.update.call((template.content || template), (key)=>{ return template.single('./' + key) || template.single('./@' + key) || key });
                        await xover.dom.combine(this, template);
                        !this.shadowMode && this.updateSlotContent();
                        this.#composing = undefined;
                    } catch(e) {
                        console.error(e, this)
                        this.#composing = undefined;
                    }
                }

                static extend(methods) {
                    xover.component.extend(this.prototype, methods);
                }

                cloneNode(deep, options = {}) {
                    let clone = Node.prototype.cloneNode.call(this, deep, options);
                    if (options.inert) {
                        clone.#inert = options.inert
                    }
                    return clone;
                }

                isEqualNode(target) {
                    return this.cloneNode() === target.cloneNode();
                }

                attributeChangedCallback(name, oldValue, value) {
									if (oldValue === null || oldValue === value) return;

									if ('_' + name in this) {
										this['_' + name] = value;
									}

									if (name == 'value') {
										xover.delay(10).then(() => {
											let change_event = new xover.listener.Event('change', { oldValue, value, newValue: value }, this);
											if (typeof(this.change) == 'function') this.change(change_event);
											window.dispatchEvent(change_event);
										});
									}
								}

                adoptedCallback() {
                    if (!this.ownerDocument.contains(this)) return; //usually when cloning
                    if (this.ownerDocument.disconnected) return; //methods like matches reattaches deleted node to test selector
                    //debugger
                }

                connectedCallback() {
                    if (!this.ownerDocument.contains(this)) return; //usually when cloning
                    if (this.ownerDocument.disconnected) return; //methods like matches reattaches deleted node to test selector
                    if (this.#inert) {
                        this.#inert = undefined;
                        return;
                    }
                    //if (typeof(this.checkVisibility) == 'function' ? !this.checkVisibility() : !this.ownerDocument.contains(this)) return;
                    this.#template_observer = this.#template_observer || new MutationObserver(async (mutations, observer) => {
                        for (const mutation of mutations) {
                            if (mutation.removedNodes.length) {
                                this.compose();
                            }
                        }
                    })
                    this.#template_observer.observe(this.template, { childList: true, subtree: true });
                    this.append(...this.#statusNodes.cloneNode(true).childNodes);
                    this.compose()
                }

                remove() {
                    this.parentNode && this.parentNode.removeChild(this);
                    delete this.initialData;
                }

                async updateSlotContent(shadowRoot = this.shadowRoot || this) {
                    let self = this;
                    for (let el of shadowRoot.querySelectorAll('[part]')) {
                        this.parts[el.getAttribute("part")] = el
                    }
                    if (this.initialChildNodes.hasChildNodes()) {
                        let attributes = this.attributes;
                        for (let slot of [...(shadowRoot || this).querySelectorAll("slot")].filter(el => !el.assignedNodes().length)) {
                            if (slot.hasAttribute("name")) {
                                if (slot.getAttribute("name") in attributes) {
                                    let reference = document.createElement("span");
                                    reference.setAttribute("slot", slot.getAttribute("name"));
                                    reference.innerHTML = attributes[slot.getAttribute("name")];
                                    if (shadowRoot) {
                                        this.append(reference)
                                        slot.assign(reference)
                                    } else {
                                        slot.replaceWith(reference);
                                        //slot.replaceChildren(clone.getAttribute(slot.getAttribute("name")));
                                    }
                                } else {
                                    let slots = this.fragment.querySelectorAll(\`[slot="\${slot.getAttribute("name")}"]\`);
                                    if (slots.length) {
                                        slot.replaceWith(...slots)
                                    }
                                }
                            } else if (!slot.attributes.length) {
                                const nodes = [...this.initialChildNodes.childNodes].filter(el => !el.attributes || !el.hasAttribute("slot"));
                                slot.replaceWith(...nodes);
                                this.#defaultSlotNodes = nodes;
                            }
                        }
                    }
                    let observable_attributes = new Map()
                    await xover.signal.update.call(shadowRoot || this, function (key, match) {
                        let attr_match = self.single('./'+key);
                        attr_match && observable_attributes.set(attr_match.name, this);
                        return attr_match || match
                    });
                    this.#observer = new MutationObserver((mutations, observer) => {
                        for (const mutation of mutations) {
                            const target = mutation.target;
                            const attr = target.getAttributeNodeNS(mutation.attributeNamespace, mutation.attributeName);
                            xover.signal.update.call(shadowRoot || this, function (key, match) {
                                let attr_match = self.single('./'+key);
                                attr_match && observable_attributes.set(attr_match.name, this);
                                return attr_match || match
                            });
                        }
                    });
                    this.#observer.disconnect();
                    if (observable_attributes.size) {
                        this.#observer.observe(this, { attributeOldValue: true, attributeFilter: [...observable_attributes.keys()]})
                    }
                    await xover.component.applyScripts(this, shadowRoot, this.constructor);
                    this.#initialChildNodesObserver = new MutationObserver(async (mutations, observer) => {
                        if ((mutations.some(mutation => mutation.removedNodes.length) || mutations.some(mutation => mutation.addedNodes.length))) {
                            self.compose();
                        }
                    })
                    this.#initialChildNodesObserver.observe(this.#initialChildNodes, { childList: true, subtree: true });
                }
                
                static get observedAttributes() {
                    return ['value', 'text'];
                }

                get adoptedStyleSheets() {
                    return this.#adoptedStyleSheets;
                }

                get parts() {
                    return this.#parts;
                }
                get template() {
                    return this.#template;
                }
                get composing() {
                    return this.#composing;
                }

                get text() {
                    return "_text" in this ? this._text : this.getAttribute("text");
                }
                set text(input) {
                    this._text = input;
                }

                get value() {
                    return "_value" in this ? this._value : this.getAttribute("value");
                }
                set value(input) {
                    this._value = input;
                }

                get defaultSlotContent() {
                    return {
                        declared: [...this.#initialChildNodes.childNodes],
                        rendered: [...this.#defaultSlotNodes]
                    };
                }

                get initialChildNodes() {
                    return this.#initialChildNodes.cloneNode(true);
                }
                set initialChildNodes(initialChildNodes) {
                    if (!instanceOf.call(initialChildNodes, DocumentFragment)) {
                        initialChildNodes = xover.xml.createFragment(initialChildNodes)
                    }
                    if (!this.#initialChildNodes.isEqualNode(initialChildNodes)) {
                        this.#initialChildNodes.replaceChildren(...initialChildNodes.childNodes);
                        /*if (typeof(this.init)=='function') {
                            this.init(this.shadowRoot);
                        } else {
                            this.compose()
                        }*/
                    }
                }

                disconnectedCallback() {
                    this.#template_observer && this.#template_observer.disconnect();
                }
            }
            customElements.define("${component_name}", ${class_name});
            xover.components["${component_name}"] = component_name;
        `)
	}
	for (const iframe of [...document.querySelectorAll("iframe")]) {
		window.dispatchEvent(new xover.listener.Event('init', {}, iframe));
	}
	xover.signal.update()
}

xover.initializeElementListeners = function (document = window.document) {
	const observer = new MutationObserver((mutationsList, observer) => {
		if (event && event.type == 'input') return;
		for (const mutation of mutationsList) {
			if (mutation.type === 'characterData') {
				// Handle text node changes here
				const changedTextNode = mutation.target;
				let scope = changedTextNode.scope;
				if (!scope) continue;
				scope.set(changedTextNode.nodeValue);
			}
		}
	});

	document.querySelectorAll('img').forEach(el => el.addEventListener('error', function () {
		if (event && (event.srcEvent || event).type == 'error') {
			window.dispatchEvent(new xover.listener.Event('error', { event: event }));
		}
	}));

	document.querySelectorAll('input,textarea').forEach(el => {
		for (let event_name of ['focus', 'focusin', 'blur']) {
			let listeners = xover.listener.get(event_name);
			if (listeners) {
				for (let [, [[key, fn]]] of [...listeners]) {
					el.removeEventListener(event_name, fn)
				}
				el.removeEventListener(event_name, xover.listener.event_handler)
				el.addEventListener(event_name, (event) => xover.listener.event_handler(event, el))
			}
		}
	});

	document.querySelectorAll('textarea').forEach(el => el.addEventListener('mouseup', function (event) {
		let el = event.currentTarget;
		let scope = el.scope;
		if (scope instanceof Attr) {
			if (!scope.ownerElement) return;
			scope.ownerElement.set(`height:${scope.localName}`, el.offsetHeight, { silent: true });
			scope.ownerElement.set(`width:${scope.localName}`, el.offsetWidth, { silent: true });
		} else if (scope instanceof Element) {
			scope.set('state:height', el.offsetHeight, { silent: true });
			scope.set('state:width', el.offsetWidth, { silent: true });
		}
	}));

	document.querySelectorAll('[xo-slot="text()"]').forEach(el => observer.observe(el, { characterData: true, subtree: true }));
	document.querySelectorAll('[xo-slot="text()"]').forEach(el => el.addEventListener('blur', function () {
		let target = event.target;
		let new_text = target.textContent;
		let scope = target.scope;
		if (scope) scope.set(new_text);
	}))
}

class CustomElement {
	constructor(target) {
		this.target = target;
	}

	match() {
		return customElements.get(this.localName) || this.attributes && customElements.get(this.getAttribute("is"));
	}
}

class Structure {
	constructor(map = new Map(), properties = {}) {
		Object.defineProperties(map, properties);
		return new Proxy(map, {
			get: function (self, key) {
				if (self instanceof Node) {
					let nodes = [...self.childNodes].filter(el => el.matches(key));
					if (nodes.length) {
						self[key] = nodes.map(node => new Structure(node, properties));
						if (self[key].length == 1) {
							self[key] = self[key][0]
						}
					}
				}
				if (typeof self[key] === 'function') {
					if (self.hasOwnProperty(key)) return self[key];
					let fn = self[key].bind(self);
					return key !== 'get' ? fn : function (...args) {
						let result = fn.apply(self, args);
						if (!result) {
							self.set.bind(self)(args[0], new xover.Source(args[0]).document);
							result = fn.apply(self, args);
						}
						return result
					}
				}
				if (self instanceof Node) {
					if (!instanceOf.call(self[key], Node)) {
						self[key] = new Structure(document.createComment("ack:no-node"));
					}
				} else if (!(key in self)) {
					self[key] = new Structure(map instanceof Map ? new Map() : {}, properties)
				}
				return self[key];
			},
			set: function (self, key, value) {
				self[key] = value;
				return true;
			}
		});
	}
}

class Subscribers extends Map {
	constructor(map) {
		super();
		return this
	}

	async evaluate(...args) {
		for (let [ref, parser] of [...this.entries()]) {
			let element = ref.closest("*");
			instanceOf.call(element, Element) && element.classList.add("xo-syncing")
			await xover.subscribers.evaluate.apply(this, [ref, args.slice(-1)[0] || parser])
		}
	}
}

xover.subscribers = new Structure(new Map(), {
	evaluate: {
		value: async function (target, contextParser) {
			let self = this;
			const evaluate = async function (contextParser) {
				let ref = this;
				if (this instanceof Node) {
					const formula = this.formula || '';
					const evaluate_match = async (full_match, match) => {
						let [value, else_value] = match.split(/\s*\|\|\s*/);
						//let source = ref.source;
						//source && source.document && await source.document.ready
						let [variable, scope = ref] = xover.hasOwnProperty(value.split("::")[0]) ? value.split("::").reverse() : xover.hasOwnProperty(value.split(":")[0]) ? value.split(":").reverse() : [value];
						let subscriber;
						Object.defineProperty(ref, 'formula', {
							value: formula
						})
						if (typeof (scope) == 'string' && scope in xover) {
							if (!xover.subscribers[scope || ''][variable].has(ref)) {
								xover.subscribers[scope || ''][variable].set(ref, formula);
							}
							return xover[scope || ''][variable];
						} else {/*if (instanceOf.call(scope, Node))*/
							//await scope.ready
							try {
								value = typeof (contextParser) == 'function' ? await contextParser.call(scope, match, full_match) : (scope.documentElement || scope).single(match) || '';
								if (match == value) {
									try {
										return eval(value)
									} catch (e) {
										return ''
									}
								} else if (instanceOf.call(value, Node)) {
									return value
								} else {
									return xover.xml.encodeEntities(value)
								}
							} catch (e) {
								console.error(e)
								return else_value !== undefined ? else_value : full_match
								/*typeof (e.render) == 'function' ? e.render() : String(e).alert()*/
							}
						}
					}
					let value = '';
					let lastIndex = 0;
					let formula_match;
					let has_match = false;
					let formula_regex = /\{[\$\{]([^\}]+)\}?\}/g;
					while ((formula_match = formula_regex.exec(formula)) !== null) {
						has_match = true;
						value += formula.slice(lastIndex, formula_match.index);
						value += await evaluate_match(formula_match[0], formula_match[1]);
						lastIndex = formula_match.index + formula_match[0].length;
					}
					value = has_match ? value + formula.slice(lastIndex) : formula;
					if (ref.textContent != value) {
						if ([Node.TEXT_NODE, Node.ELEMENT_NODE].includes(ref.nodeType) && (value.indexOf("<") != -1 || value.indexOf("{{") != -1)) {
							let node = value.indexOf("<") != -1 ? xover.string.toHTML(value) : new Text(value);
							ref.replaceWith(node);
							node.formula = formula;
							if (instanceOf.call(self, Map)) {
								let fn = self.get(ref);
								self.delete(ref);
								self.set(node, fn);
							}
							ref = node;
						} else if ([Node.TEXT_NODE, Node.ATTRIBUTE_NODE].includes(ref.nodeType)) {
							if (value.indexOf("&") != -1) {
								ref.textContent = xover.string.htmlDecode(value);
							} else {
								ref.textContent = value;
							}
						} else {
							console.warn('XOver: unsupported node for formula output', { nodeType: ref.nodeType });
						}
					}
					let element = ref.closest("*");
					element.classList.remove("xo-syncing")
					if (ref.closest("slot") === element) {
						element.classList.add("xo-formula-solved")
					}
				} else {
					for (let value of args) {
						try {
							let val = eval(`(${value})`);
							if (val != undefined) {
								return val;
							}
						} catch (e) {
							if (e instanceof ReferenceError) {
								return String(value)
							} else {
								console.error(e)
							}
						}
					}
				}
			}
			for (let [subscriber, subelement] of target instanceof Node && [[target, target.formula]] || this instanceof Map && this.entries() || Object.entries(this) || []) {
				if (subelement instanceof Map && subelement.hasOwnProperty("evaluate")) {
					await subelement.evaluate()
					continue;
				}
				if (typeof (subelement) !== 'string') continue;
				if (subscriber instanceof Attr && !subscriber.ownerElement) {
					this.delete(subscriber)
					continue;
				}
				if (!subscriber.hasOwnProperty("evaluate")) {
					Object.defineProperty(subscriber, 'evaluate', {
						value: evaluate
					})
				}
				if (!subscriber.hasOwnProperty("formula") && instanceOf.call(subscriber, Node)) {
					Object.defineProperty(subscriber, 'formula', {
						value: formula
					})
				}
				await subscriber.evaluate(contextParser)
			}
		}
	}
});

xover.signal = {};
Object.defineProperties(xover.signal, {
	"update": {
		writable: false, configurable: false,
		value: async function (contextParser = function (key) { return this.single('./' + key) || this.single('./@' + key) || key }) {
			let target = instanceOf.call(this, Node) && this || document;
			let subscribers = target.subscribers || new Subscribers();
			for (let subscriber of instanceOf.call(target, Node) && typeof (target.select) == 'function' && target.selectNodes(`.//@*[contains(.,'{$')][contains(.,'}')]|.//@*[contains(.,'{{')][contains(.,'}}')]|.//text()[contains(.,'{$')][contains(.,'}')]|.//text()[contains(.,'{{')][contains(.,'}}')]|.//html:slot[not(ancestor::html:code)]/text()[contains(.,'{$') or contains(.,'{{') or contains(.,'$\{')][contains(.,'}}')]`).filter(el => !subscribers.has(el)) || []) {
				if (subscriber.closest("script")) continue;
				if (instanceOf.call(subscriber, Attr)) {
					if (!subscriber.hasOwnProperty("formula")) {
						Object.defineProperty(subscriber, 'formula', {
							value: subscriber.value
						})
					}
					if (contextParser.nodeType && !subscriber.hasOwnProperty("signalContext")) {
						Object.defineProperty(subscriber, 'signalContext', {
							value: contextParser
						})
					}
					subscriber.parentNode.classList.add("xo-syncing")
					subscribers.set(subscriber, contextParser);
				} else if (instanceOf.call(subscriber, Text)/* && !instanceOf.call(subscriber.closest("*"), HTMLSlotElement)*/) {
					const fragment = document.createDocumentFragment();
					const placeholderRegex = /\{[\$\{]([^\}]+)\}?\}/g;
					let lastIndex = 0;
					const text_content = subscriber.value;
					let match;
					while ((match = placeholderRegex.exec(text_content)) !== null) {
						const [fullMatch, placeholderContent] = match;
						if (match.index > lastIndex) { //non-placeholder
							const slot = new Text(text_content.slice(lastIndex, match.index));
							fragment.appendChild(slot);
						}

						const slot = new Text()//document.createElement("slot");
						//slot.closest("*").classList.add("xo-syncing");
						slot.signalContext = contextParser;
						slot.textContent = '';
						//if (!slot.hasOwnProperty("formula")) {
						Object.defineProperty(slot, 'formula', {
							value: fullMatch
						})
						//}
						if (contextParser.nodeType && !slot.hasOwnProperty("signalContext")) {
							Object.defineProperty(slot, 'signalContext', {
								value: contextParser
							})
						}
						fragment.appendChild(slot);
						subscribers.set(slot, contextParser);
						lastIndex = match.index + fullMatch.length;
					}

					if (lastIndex < text_content.length) {// Append remaining text after the last placeholder
						const remainingText = new Text(text_content.slice(lastIndex));
						fragment.appendChild(remainingText);
					}

					if (fragment.hasChildNodes()) {
						subscriber.replaceWith(...fragment.childNodes);
						continue;
					}
				}
			}
			if (subscribers.size) {
				target.subscribers = subscribers;
				await subscribers.evaluate(contextParser);
			}
		}
	}
});
xover.evaluateReferencers = xover.signal.update;

xover.json = {};

xover.listener = new Map();
xover.listener.objects = new WeakMap();
xover.listener.resolve = function (handler) {
	if (typeof handler === 'function') return handler;
	if (typeof handler !== 'string') return;
	try {
		const resolved = handler.split('.').reduce((object, key) => object?.[key], globalThis);
		return typeof resolved === 'function' ? resolved : undefined;
	} catch (e) {
		return;
	}
};
xover.listener.event_handler = function (event, el) {
	window.dispatchEvent(new xover.listener.Event(event.type, { event: event }, el));
};
xover.listener.params = {};
xover.listener.Event = function (event_name, params = {}, context = (event || {}).srcElement, sourceEvent = event && event.srcEvent || event) {
	if (!(this instanceof xover.listener.Event)) return new xover.listener.Event(event_name, params, context, sourceEvent);
	//let _event = new CustomEvent(event_name, { detail: params, cancelable: true });
	let node;
	let [scoped_event, predicate] = event_name.split(/::/);
	if (predicate && predicate.match(/^#[^:]+:[^:\[]+$/)) {
		scoped_event = event_name;
		predicate = null;
	}
	let args = context instanceof ErrorEvent && { message: event.message, filename: event.filename, lineno: event.lineno, colno: event.colno } || context instanceof Event && {} || { detail: params, cancelable: true };
	let _event = eval(`new ${(context instanceof ErrorEvent) && context.constructor.name || 'CustomEvent'}(${context instanceof Event && `'${context.constructor.name}'` || 'scoped_event'}, {cancelable: true, bubbles: true, ...args})`);
	if (!xo.listener.get(event_name)) return _event; //optimize by returning simple event if no listener
	let _srcEvent = sourceEvent;
	Object.defineProperty(_event, 'srcEvent', {
		get: function () {
			return _srcEvent;
		}
	})
	Object.defineProperty(_event, 'context', {
		get: function () {
			return context;
		}
	})
	if (_event.detail) {
		_event.detail["designMode"] = _event.detail.hasOwnProperty("designMode") ? _event.detail["designMode"] : document.designMode == 'on';
		if (event && (typeof (context) == 'function' || context instanceof Window)) {
			console.info(event.type, context)
		}
		if (context instanceof Attr) {
			_event.detail["element"] = _event.detail["element"] || context.parentNode;
			_event.detail["attribute"] = _event.detail["attribute"] || context;
			_event.detail["value"] = _event.detail.hasOwnProperty("value") ? _event.detail["value"] : context.value;
			_event.detail["store"] = _event.detail["store"] || context.ownerDocument.store;
			_event.detail["source"] = _event.detail["source"] || context.ownerDocument.source;
			node = context
		} else if (context instanceof Element) {
			_event.detail["element"] = _event.detail["element"] || context;
			_event.detail["value"] = _event.detail.hasOwnProperty("value") ? _event.detail["value"] : context.textContent;
			_event.detail["store"] = _event.detail["store"] || context.ownerDocument.store;
			_event.detail["source"] = _event.detail["source"] || context.ownerDocument.source;
			node = context
		} else if (context instanceof Document) {
			_event.detail["stylesheets"] = _event.detail.hasOwnProperty("stylesheets") ? _event.detail["stylesheets"] : context.stylesheets;
			_event.detail["settings"] = _event.detail["settings"] || context.settings;
			_event.detail["document"] = _event.detail["document"] || context;
			_event.detail["element"] = _event.detail["element"] || context.firstElementChild;
			_event.detail["store"] = _event.detail["store"] || context.store;
			_event.detail["source"] = _event.detail["source"] || context.source;
			_event.detail["target"] = _event.detail["target"] || context.documentElement;
		} else if (context instanceof xover.Store) {
			//_event.detail["tag"] = _event.detail["tag"] || context.tag;
			_event.detail["stylesheets"] = _event.detail.hasOwnProperty("stylesheets") ? _event.detail["stylesheets"] : context.stylesheets;
			_event.detail["store"] = _event.detail["store"] || context;
			_event.detail["source"] = _event.detail["source"] || context;
			_event.detail["target"] = _event.detail["target"] || context.documentElement;
		} else if (context instanceof xover.Source) {
			//_event.detail["tag"] = _event.detail["tag"] || context.tag;
			_event.detail["source"] = _event.detail["source"] || context;
			_event.detail["target"] = _event.detail["target"] || context.documentElement;
			_event.detail["settings"] = _event.detail["settings"] || context.settings;
		} else if (context instanceof Response) {
			_event.detail["response"] = _event.detail["response"] || context;
			_event.detail["request"] = _event.detail["request"] || context.request;
			_event.detail["target"] = _event.detail["target"] || context.documentElement;
			_event.detail["settings"] = _event.detail["settings"] || context.settings;
			_event.detail["document"] = _event.detail["document"] || context.document;
			_event.detail["json"] = _event.detail["json"] || context.json;
			_event.detail["body"] = _event.detail["body"] || context.body;
			_event.detail["bodyType"] = _event.detail["bodyType"] || context.bodyType;
			_event.detail["status"] = _event.detail["status"] || context.status;
			//_event.detail["tag"] = _event.detail["tag"] || context.tag;
			node = _event.detail["return_value"] || context.document;
			node = node instanceof Document && node.documentElement || node;
		} else if (context instanceof URL || context instanceof Request) {
			let url = context instanceof URL ? context : context.url;
			_event.detail["settings"] = _event.detail["settings"] || context.settings || url.settings;
			_event.detail["parameters"] = _event.detail["parameters"] || context.searchParams || url.searchParams;
			_event.detail["searchParams"] = _event.detail["searchParams"] || context.searchParams || url.searchParams;
			_event.detail["search"] = _event.detail["search"] || context.search || url.search;
			_event.detail["tag"] = _event.detail["tag"] || context.tag || context.hash || url.hash;
			_event.detail["hash"] = _event.detail["hash"] || context.hash || url.hash;
			_event.detail["href"] = _event.detail["href"] || context.href || url.href;
			_event.detail["url"] = _event.detail["url"] || url;
			if (context instanceof Request) {
				_event.detail["request"] = _event.detail["request"] || context;
			}
		}
		if (context instanceof Node) {
			_event.detail["parentNode"] = _event.detail.hasOwnProperty("parentNode") ? _event.detail["parentNode"] : (context.formerParentNode || context.parentNode);
			_event.detail["nextNode"] = _event.detail.hasOwnProperty("nextNode") ? _event.detail["nextNode"] : context.nextNode;
			_event.detail["previousNode"] = _event.detail.hasOwnProperty("previousNode") ? _event.detail["previousNode"] : context.previousNode;
			_event.detail["node"] = _event.detail["node"] || context;
			_event.detail["target"] = _event.detail["target"] || context;
			_event.detail["document"] = _event.detail["document"] || context.ownerDocument;
			_event.detail["url"] = _event.detail["url"] || (context.ownerDocument || context).url;
			node = context
		}
		if (_event.detail["url"] && _event.detail["url"] instanceof URL) {
			let url = _event.detail["url"];
			_event.detail["settings"] = _event.detail["settings"] || context.settings || url.settings;
			_event.detail["parameters"] = _event.detail["parameters"] || context.searchParams || url.searchParams;
			_event.detail["searchParams"] = _event.detail["searchParams"] || context.searchParams || url.searchParams;
			_event.detail["search"] = _event.detail["search"] || context.search || url.search;
			_event.detail["tag"] = _event.detail["tag"] || context.tag || context.hash || url.hash;
			_event.detail["tags"] = _event.detail["tags"] || context.tags || url.tags;
			_event.detail["hash"] = _event.detail["hash"] || context.hash || url.hash;
			_event.detail["host"] = _event.detail["host"] || context.host || url.host;
			_event.detail["href"] = _event.detail["href"] || context.href || url.href;
			_event.detail["basepath"] = _event.detail["basepath"] || context.basepath || url.basepath;
			_event.detail["path"] = _event.detail["path"] || context.path || url.path;
			_event.detail["pathname"] = _event.detail["pathname"] || context.pathname || url.pathname;
			_event.detail["port"] = _event.detail["port"] || context.port || url.port;
			_event.detail["protocol"] = _event.detail["protocol"] || context.protocol || url.protocol;
			_event.detail["resource"] = _event.detail["resource"] || context.resource || url.resource;
		}
		if (params && params.constructor === [].constructor) {
			_event.detail["args"] = _event.detail["args"] || params;
		}
		_event.detail["srcElement"] = _event.detail["srcElement"] || (event || {}).srcElement || _event.detail["target"];
		if (context) {
			let tag = [_event.detail["tag"], typeof (context) === 'string' && context || undefined, (predicate || '')[0] = '#' && predicate, null].coalesce();
			if (tag != null) _event.detail["tag"] = tag;
		}
		_event.detail["tags"] = _event.detail["tags"] || new Set();
		if (_event.detail["tag"]) {
			_event.detail["tags"].add(_event.detail["tag"]);
		}
	}
	return _event;
}
xover.listener.Event.prototype = Object.create(CustomEvent.prototype);

Event.srcElement = Event.srcElement || Object.getOwnPropertyDescriptor(Event.prototype, 'srcElement');
CustomEvent.srcElement = CustomEvent.srcElement || Object.getOwnPropertyDescriptor(CustomEvent.prototype, 'srcElement');
Object.defineProperty(CustomEvent.prototype, 'srcElement', {
	get: function () {
		let current_event = this;
		while (current_event.srcEvent) {
			current_event = current_event.srcEvent
		}
		return Event.srcElement.get.call(this);
	}
});


Object.defineProperty(xover.listener, 'matches', {
	value: function (context, event_type, event_tags) {
		let [scoped_event, predicate] = event_type.split(/::/);
		if (predicate && predicate.match(/^#[^:]+:[^:\[]+$/)) {
			scoped_event = event_type;
			predicate = null;
		}
		event_type = scoped_event;
		let default_predicate = Object.fromEntries([
			['change', '@value'],
			['remove', '*'],
			['append', '*'],
			['render', '*'],
			['progress', Element]
		]);
		let matches_default = function (context, predicate) {
			if (!predicate) return true;

			if (typeof predicate === 'function') {
				return context instanceof predicate;
			}

			return typeof context.matches === 'function' &&
				context.matches(predicate);
		};

		context = context instanceof Window && event_type.split(/^[\w\d_-]+::/)[1] || context;
		let fns = new Map();
		if (/*!context.disconnected && */xover.listener.get(event_type)) { //TODO: check if this is needed
			while (context) {
				let tags = new Set([
					...(event_tags || []),
					...(context && context.tags || []),
					context && context.tag
				].filter(Boolean));/*TODO: Revisar este cambio de la IA*/
				let handlers = [
					...[...(xover.listener.get(event_type)?.values() || [])].flatMap(predicates => [...predicates.entries()]),
					...[...(xover.listener.objects.get(context)?.get(event_type)?.values() || [])].map(handler => [context, handler])
				].map(([predicate, fn]) => [predicate || '', fn]);
				for (let [, handler] of handlers
					.filter(([predicate, handler]) => {
						const matches_tag = !handler.tag ||
							tags.has(handler.tag) ||
							tags.has(handler.tag.replace(/^#/, '')) ||
							(/^#([^:]+):\*$/.test(handler.tag) && [...tags].some(tag =>
								typeof tag === 'string' && tag.replace(/^#/, '').startsWith(`${handler.tag.slice(1, -2)}:`)
							));
						if (predicate && typeof predicate === 'object') return matches_tag && context === predicate;
						const matches_predicate = predicate
							? predicate[0] == '#' && (
								tags.has(predicate) ||
								tags.has(predicate.replace(/^#/, '')) ||
								(/^#([^:]+):\*$/.test(predicate) && [...tags].some(tag =>
									typeof tag === 'string' && tag.replace(/^#/, '').startsWith(`${predicate.slice(1, -2)}:`)
								))
							) ||
							typeof (context.matches) === 'function' &&
							context.matches(predicate)
							: handler.tag || handler.scope || matches_default(context, default_predicate[event_type]);
						return matches_tag && matches_predicate;
					})
					.filter(([, handler]) =>
						!handler.scope ||
						handler.scope.prototype &&
						context instanceof handler.scope ||
						handler.scope.name &&
						existsFunction(handler.scope.name) &&
						handler.scope.name == context.name
					)
				) {
					handler.context = context;
					fns.set(handler.key || `[${handler.selectors.join(',')}]=>${handler.toString()}`, handler);
				}
				context = ["click"].includes(event_type) ? context.parentNode : null;
			}
		}
		return fns;
	},
	writable: false, enumerable: false, configurable: false
})

xover.listener.debugger = new Map()

Object.defineProperty(xover.listener, 'debug', {
	value: function (...args) {
		let reference, subreference
		for (let arg of args) {
			if (arg instanceof Object) {
				xover.listener.debugger.set(arg, (xover.listener.debugger.get(arg) || true))
			}
			if (arg instanceof Attr) {
				reference = `@${arg.nodeName}`
				subreference = arg.parentNode
			} else if (arg instanceof Node && !arg.ownerDocument.contains(arg)) {
				reference = arg.nodeName
				subreference = arg.constructor
			} else if (arg instanceof Element || arg instanceof Comment) {
				reference = arg.nodeName
				subreference = arg
			} else if (arg instanceof Node) {
				reference = `${arg instanceof Attr ? '@' : ''}${arg.nodeName}`
				subreference = arg.parentNode
			} else if (typeof (arg) == 'string') {
				reference = arg
			} else if (typeof (arg) == 'function') {
				reference = arg.name || arg
				subreference = Function
			} else if (arg instanceof Event) {
				reference = arg.name || arg
				subreference = Event
			} else if (arg instanceof Object && arg.constructor) {
				reference = reference || arg
				subreference = arg.constructor
			}
		}
		reference = reference || '*'
		subreference = subreference || '*'

		xover.listener.debugger.set(reference, (xover.listener.debugger.get(reference) || new Map()))
		let target = xover.listener.debugger.get(reference);
		target.set(subreference, (target.get(subreference) || true))
	},
	writable: false, enumerable: false, configurable: false
})

Object.defineProperty(xover.listener.debug, 'matches', {
	value: function (...args) {
		let map = args.pop() || xover.listener.debugger;
		let handler = args.pop();
		if (!map.size) return false;
		let context = this;
		let reference_debugger = map.get(context) || map.get(event.type) || map.get(`${context instanceof Attr ? '@' : ''}${context.nodeName}`) || map.get('*') || new Map();
		if (!reference_debugger.size) return false;
		if (reference_debugger.get('*') || reference_debugger.get(handler) || reference_debugger.get(event) || handler && reference_debugger.get(handler.constructor) || reference_debugger.get(context instanceof Attr && context.parentNode || context) || reference_debugger.get(event.constructor) || handler && (handler.selectors || []).some(selector => reference_debugger.get(selector)) || [...map].some(([reference]) => reference instanceof Function && context instanceof reference)) {
			return true
		}
		return false;
	},
	writable: false, enumerable: false, configurable: false
})

xover.listener.debuggerExceptions = new Map()

Object.defineProperty(xover.listener, 'debugException', {
	value: function (...args) {
		let reference = '*', event = '*';
		for (let arg of args) {
			if (arg instanceof HTMLElement) {
				reference = arg
			} else if (typeof (arg) == 'string') {
				event = arg
			} else if (typeof (arg) == 'function') {
				reference = arg
			}
		}
		if (!xover.listener.debuggerExceptions.has(reference)) {
			xover.listener.debuggerExceptions.set(reference, new Map())
		}
		xover.listener.debuggerExceptions.get(reference).set(event, true)
	},
	writable: false, enumerable: false, configurable: false
})

xover.listener.maxRecursion = 200;
class EventHistory {
	constructor(queryString) {
		this.handlers = new Map();
		this.oldValues = new WeakMap(); // Element -> Map(attrName -> Map(oldValue -> count))
	}

	_key(item) {
		if (item instanceof Attr) {
			let el = item.ownerElement || item.parentNode
			let name = item.name || item.nodeName
			return { el, name }
		}
		return { el: item, name: null }
	}

	// ====== recursion by handler+target ======

	set(handler, item) {

		let { el } = this._key(item)
		if (!el) return

		this.handlers.set(handler, (this.handlers.get(handler) || new Map()))
		let target = this.handlers.get(handler)

		let count = (target.get(el) || 0) + 1
		count = count < 1 ? 1 : count
		target.set(el, count)

		xover.delay(100).then(() => {
			this.delete(handler, el)
		})

	}

	get(handler, item) {
		let { el } = this._key(item)
		if (!el) return

		return (this.handlers.get(handler) || new Map()).get(el)

	}

	delete(handler, item) {
		let { el } = this._key(item)
		if (!el) return

		let target = this.handlers.get(handler) || new Map()
		let count = (target.get(el) || 0) - 1
		count = count < 0 ? 0 : count

		if (count) {
			target.set(el, count)
		} else {
			target.delete(el)
		}

		if (this.handlers.get(handler) && !this.handlers.get(handler).size) {
			this.handlers.delete(handler)
		}
	}

	has(handler, item) {
		let { el } = this._key(item)
		if (!el) return false

		let count = (this.handlers.get(handler) || new Map()).get(el) || 0
		return count > 0

	}

	overflowed(handler, item, maxRecursion = xover.listener.maxRecursion) {

		let count = this.get(handler, item) || 0
		return count > maxRecursion

	}

	// ====== cycle guard by detail.old (Element + attrName) ======

	trackOld(item, old) {

		if (old === undefined) return

		let { el, name } = this._key(item)
		if (!el || !name) return

		let attrMap = this.oldValues.get(el)
		if (!attrMap) {
			attrMap = new Map()
			this.oldValues.set(el, attrMap)
		}

		let valueMap = attrMap.get(name)
		if (!valueMap) {
			valueMap = new Map()
			attrMap.set(name, valueMap)
		}

		let key = `${old}`
		valueMap.set(key, (valueMap.get(key) || 0) + 1)

		xover.delay(100).then(() => {
			this.untrackOld(el, name, key)
		})

	}

	untrackOld(el, name, key) {

		let attrMap = this.oldValues.get(el)
		if (!attrMap) return

		let valueMap = attrMap.get(name)
		if (!valueMap) return

		let count = (valueMap.get(key) || 0) - 1
		count = count < 0 ? 0 : count

		if (count) valueMap.set(key, count)
		else valueMap.delete(key)

		if (!valueMap.size) attrMap.delete(name)

	}

	hasOld(item, old) {

		if (old === undefined) return false

		let { el, name } = this._key(item)
		if (!el || !name) return false

		let attrMap = this.oldValues.get(el)
		if (!attrMap) return false

		let valueMap = attrMap.get(name)
		if (!valueMap) return false

		return (valueMap.get(`${old}`) || 0) > 0

	}

}

xover.listener.history = new EventHistory();

Object.defineProperty(xover.listener, 'dispatcher', {
	value: function (event) {
		let asynchronous = false;
		const dispatcher_arguments = arguments;
		const dispatch = async function () {
		if (xover.listener.off === true) return;
		let context = event.context || /*!(event instanceof CustomEvent) && */event.target /*|| null*/;
		if (!context || !context.ownerElement && context.nodeType === Node.ATTRIBUTE_NODE) return;
		//if ((context.ownerDocument || context).disconnected && !((event.detail || {}).listeners || {}).size) return;
		if (event.type === 'change' && context.nodeType === Node.ELEMENT_NODE && context.matches(`input:checked:not([checked])`)) { //fixes attribute discrepance with value
			context.setAttribute("checked", context.checked)
		}
		let eventContext = context

		let old =
			event &&
				event.detail &&
				typeof event.detail === "object"
				? event.detail.old
				: undefined

		let hasOldGuard = false

		if (old !== undefined && instanceOf.call(eventContext, Attr)) {
			if (xover.listener.history.hasOld(eventContext, old)) {
				return
			}

			hasOldGuard = true
		}
		if (xover.listener.debug.matches.call(context, null, xover.listener.debugger) && !xover.listener.debug.matches.call(context, null, xover.listener.debuggerExceptions)) {
			console.debug('XOver: traced event', event.type, context);
		}
		let fns = xover.listener.matches(context, event.type, (event.detail || {}).tags);
		let handlers = new Map([...fns, ...new Map((event.detail || {}).listeners)].sort((a, b) => (a[1].priority || 0) - (b[1].priority || 0)));
		const listener_settings = context && context.settings;
		const configured = listener_settings && listener_settings.listeners && listener_settings.listeners[event.type];
		const configured_handler = xover.listener.resolve(configured);
		let configured_return;
		if (configured_handler) {
			try {
				configured_return = configured_handler.call(context, event.detail || {});
				if (configured_return instanceof Promise) {
					asynchronous = true;
					configured_return = await configured_return;
				}
				if (configured_return !== undefined && event.detail) event.detail.returnValue = configured_return;
			} catch (e) {
				configured_return = e;
				if (event.detail) event.detail.returnValue = e;
			}
		}
		if (!handlers.size) return configured_return;
		let returnValue;
		for (let handler of [...handlers.values()].reverse()) {
			let context = handler.context;
			let target = (!context.ownerElement && context.nodeType === Node.ATTRIBUTE_NODE ? context.parentNode : context);
			try {
				if (event.propagationStopped || (event.srcEvent || {}).propagationStopped || event.cancelBubble || (event.srcEvent || {}).cancelBubble) break;
				if (event.defaultPrevented && handler.priority < 0) continue;
				if (instanceOf.call(target, Request) && xover.listener.history.has(handler, target)) continue; //TODO: Check between overflowed and this method
				if (xover.listener.history.overflowed(handler, target)) {
					console.warn(`Listener dispatcher overflown`, [handler, target])
					continue;
				}
				xover.listener.history.set(handler, target);
				if (handler.conditions.length && !handler.conditions.some(condition => [...condition].every(([key, condition]) => {
					let operator = "="
					if (["*", "!", "^", "$", "~"].includes(key[key.length - 1])) {
						operator = key[key.length - 1];
						key = key.slice(0, -1);
					} else if (!condition && ["*", "!"].includes(key[0])) {
						operator = key.match(/^[!|*]*/)[0];
						key = key.slice(operator.length);
					}
					let negated = key[0] == '!' && key[1] !== '!';
					if (negated) {
						key = key.slice(operator.length);
					}
					let [arg, ...props] = key.split(/(?<=[\w\d])\./g);
					let scope;
					try {
						if (arg in (event.detail || {})) {
							scope = event.detail;
							props.unshift(arg);
						} else if (arg in event) {
							scope = event;
							props.unshift(arg);
						} else {
							scope = eval(arg); //(['window', 'location'].includes(arg.split('.')[0]) || eval(arg) === xover)
						}
						if (scope && props.length) {
							props.unshift("scope");
							scope = eval(props.join('.'))
						}
					} catch (e) {
						for (let [ix, prop] of Object.entries(props)) {
							if (!scope) continue;
							if (typeof (scope[prop.split(/\(/)[0]]) == 'function') {
								scope[prop.split(/\(/)[0]]
							}
							scope = scope[prop] != null ? scope[prop] : props.length - 1 != ix ? {} : null;
						}
					}
					if (scope instanceof Document) {
						scope = (scope.href || '').replace(/^\//, '')
					} else if (typeof (scope) === 'function') {
						scope = scope.call(context, event.detail)
					}
					if (scope == undefined) return false;
					if (!condition) {
						switch (operator) {
							case "!!":
								return !!scope
							case "!":
								return !scope
							default:
								return scope
						}
					} else {
						condition = condition.replace(new RegExp(`^("|')(.*)\\1$`, 'g'), '$2');
						result = false
						switch (operator) {
							case "!!":
								result = !!(scope instanceof Node ? scope : `${scope}`).matches(`${condition}`)
								break;
							case "!":
								result = !(scope instanceof Node ? scope : `${scope}`).matches(`${condition}`)
								break;
							case "*":
								result = `${scope}`.indexOf(`${condition}`) != -1
								break;
							case "^":
								result = `${scope}`.indexOf(`${condition}`) == 0
								break;
							case "$":
								result = `${scope}`.matches(`${condition}$`);
								break;
							case "~":
								result = `${scope}`.matches(`\\b${condition}\\b`);
								break;
							default:
								result = (scope instanceof Node ? scope : `${scope}`).matches(`${condition}`)
						}
						if (negated) {
							result = !result;
						}
						return result
					}
				}))) continue;
				//if (context.eventHistory.get(handler)) {
				//    console.warn(`Event ${event.type} recursed`)
				//}
				if (returnValue !== undefined && !(returnValue instanceof Promise) && event.detail && event.detail.value) {
					event.detail.value = returnValue;
				}
				if (xover.listener.debug.matches.call(context, handler, xover.listener.debugger) && !xover.listener.debug.matches.call(context, handler, xover.listener.debuggerExceptions)) {
					console.debug('XOver: traced listener', event.type, handler, context);
				}
				let args;
				let detail = event.detail || {};
				if ((event.detail || {}).constructor === {}.constructor && handler.toString().replace(/^[^\{\)]+/g, '')[0] == '{') {
					args = [{ event: event.srcEvent || event, ...detail, ...(detail.args || [])[0] }, ...detail.args || []];
				} else if ((handler.toString().split(/\(|\)/).splice(1, 1)[0] || '') == 'event') {
					args = [event.srcEvent || event] || detail.args || []
				} else {
					args = detail.args || dispatcher_arguments;
				}
				//args = (event instanceof CustomEvent && (
				//    event.detail instanceof Array && [...event.detail, event]
				//    || event.detail && handler.toString().replace(/^[^\{\)]+/g, '')[0] == '{'
				//    && [{ event: event.srcEvent || event, ...event.detail }, event]
				//    || (handler.toString().split(/\(|\)/).splice(1, 1)[0] || '') == 'event'
				//    && [event.srcEvent || event] || event.detail.args || [])
				//    || arguments) //former method
				returnValue = handler.apply(context, args);
				if (returnValue instanceof Promise) {
					asynchronous = true;
					returnValue = await returnValue;
				}
				if (returnValue === undefined && event.type === 'change' && detail.stopPropagation !== false && instanceOf.call(context, Attr) && detail && "old" in detail && context.value === detail.old) {
					let prev = detail.value
					detail.value = context.value

					let undo;
					try {
						undo = context.dispatch && context.dispatch("undo", { event, handler, target, prev, value: context.value })
						if (undo == false) shouldStop = false;
					} catch (e) {
					}

					//if ("stopPropagation" in detail) delete detail.stopPropagation;
					if (undo !== false) {
						returnValue = false
						event.stopPropagation()
					}
				}
				if (returnValue !== undefined) {
					//event.returnValue = returnValue; //deprecated
					if (event.detail) {
						event.detail.returnValue = returnValue;
					}
					if (detail.stopOnReturn) {
						event.stopImmediatePropagation();
						break;
					}
				}
				//if (event.srcEvent) {
				//    event.srcEvent.returnValue = event.returnValue;
				//}
				if (event.defaultPrevented && (event.srcEvent || {}).type === event.type) {
					event.srcEvent.preventDefault();
				}
				if (event.cancelBubble && (event.srcEvent || {}).type === event.type) {
					event.srcEvent.stopPropagation();
				}
			} catch (e) {
				if (event.detail) {
					event.detail.returnValue = e;
					console.error(e, handler);
				} else {
					throw e;
				}
			} finally {
				if (hasOldGuard) {
					Promise.resolve().then(() => {
						xover.listener.history.trackOld(eventContext, old)
					})
				}
			}
		}
		};
		const dispatch_result = dispatch();
		if (asynchronous && event.detail) event.detail.returnValue = dispatch_result;
		return dispatch_result;
	},
	writable: true, enumerable: false, configurable: false
});

xover.listener.silenced = new Map();
Object.defineProperty(xover.listener, 'silence', {
	value: function (name_or_list) {
		name_or_list = name_or_list instanceof Array && name_or_list || [name_or_list];
		for (let xpath of name_or_list) {
			xover.listener.silenced.set(xpath, true)
		}
	},
	writable: true, enumerable: false, configurable: false
});

xover.listener.skip_selectors = new Map();
Object.defineProperty(xover.listener, 'skipSelector', {
	value: function (name_or_list) {
		name_or_list = name_or_list instanceof Array && name_or_list || [name_or_list];
		for (let xpath of name_or_list) {
			xover.listener.skip_selectors.set(xpath, true)
		}
	},
	writable: true, enumerable: false, configurable: false
});

xover.listener.disabled = new Map();
Object.defineProperty(xover.listener, 'turnOff', {
	value: function (name_or_list) {
		if (!name_or_list) name_or_list = '*';
		name_or_list = name_or_list instanceof Array && name_or_list || [name_or_list];
		for (let name of name_or_list) {
			xover.listener.disabled.set(name, true)
		}
	},
	enumerable: false, configurable: false
});

Object.defineProperty(xover.listener, 'off', {
	get: function () {
		if (xover.listener.disabled.get('*')) return true;
		if (event) {
			return !!(xover.listener.disabled.get(event.type) || xover.listener.disabled.get(event.constructor))
		} else {
			return xover.listener.turnOff;
		}
	},
	enumerable: false, configurable: false
});

Object.defineProperty(xover.listener, 'on', {
	value: function (...args) {
		let name_or_list = [], handler, target
		for (let i = args.length - 1; i >= 0; --i) {
			if (!args[i]) continue;
			let item = args.shift();
			if (typeof (item) == 'function') {
				handler = item;
				break;
			} else if (typeof item === 'object' && !Array.isArray(item)) {
				target = item;
			} else if (item.constructor === [].constructor) {
				name_or_list = name_or_list.concat(item);
			} else {
				name_or_list.push(item);
			}
		}
		let [options = {}, other_options = {}] = args;

		let window = this;
		if (toString.call(window) != '[object Window]') {
			window = top.window
		}
		if (!name_or_list) {
			for (let [base_event, [[, [[predicate, handler]]]]] of [...xover.listener || []]) {
				let selector = `${base_event}${predicate && '::' + predicate || ''}`;
				//console.log(`Bound: ${selector}`)
				xover.listener.on.call(window, selector, handler)
			}
			return
		}
		if (xover.init.status != 'manifest-ready') {
			xover.init();
		}
		if (!name_or_list) name_or_list = '*';
		name_or_list = name_or_list instanceof Array && name_or_list || [name_or_list];
		if (!handler) {
			for (let name of name_or_list) {
				xover.listener.disabled.delete(name)
			}
			return;
		}
		handler.selectors = handler.selectors || [];
		for (let event_type of name_or_list) {
			Object.defineProperties(handler, Object.fromEntries(Object.entries(options).map(([key, value]) => [key, { value, enumerable: false, configurable: true, writable: true }])));
			handler.selectors.push(event_type);
			let [scoped_event, ...predicate] = event_type.split(/::/);
			predicate = predicate.join("::");
			const descriptor = new URL(`/${scoped_event}`, 'event:/');
			scoped_event = descriptor.pathname.slice(1);
			let conditions = descriptor.search ? [descriptor.search.slice(1)] : [];
			// A URL-like hash is an additional tag constraint:
			// `?status=401#server:request::button#login`.
			handler.tag = descriptor.hash || null;
			let [base_event, scope] = scoped_event.split(/:/).reverse();
			if (!scoped_event.includes(':') && predicate.match(/^#[^:]+:[^:\[]+$/)) {
				base_event = event_type;
				predicate = null;
			}
			try {
				if (existsFunction(scope)) {
					handler.scope = eval(scope);
				} else if (scope) {
					base_event = [scope, base_event].join(':');
					scope = undefined;
				}
			} catch (e) { e }
			window.removeEventListener(base_event, xover.listener.dispatcher);
			window.addEventListener(base_event, xover.listener.dispatcher/*, options --removed for it might cause event to trigger multiple times*/);
			handler.conditions = handler.conditions || conditions && [] || undefined;
			for (let condition of conditions) {
				let params;
				condition = "?" + condition.replace(/=/g, "%3D");
				condition = condition.replace(/([&?](?:\.?\w+)+[*^$~!]?)%3D/g, "$1=");
				condition = condition.slice(1);
				if ('!'.includes(condition[0])) {
					params = new URLSearchParams("?")
					params.set(condition, "")
				} else {
					params = new URLSearchParams("?" + condition)
				}
				handler.conditions.push(params);
			}
			/*TODO: Revisar este cambio de la IA*/
			if (target) {
				if (!xover.listener.has(base_event)) xover.listener.set(base_event, new Map());
				if (!xover.listener.objects.has(target)) xover.listener.objects.set(target, new Map());
				const events = xover.listener.objects.get(target);
				if (!events.has(base_event)) events.set(base_event, new Map());
				events.get(base_event).set(`[${handler.selectors.join(',')}]=>${handler.toString()}`, handler);
				continue;
			}
			let event_array = xover.listener.get(base_event) || new Map();
			const handler_key = handler.key || `[${handler.selectors.join(',')}]=>${handler.name || handler.toString()}`;
			let handler_map = event_array.get(handler_key) || new Map();
			handler_map.set(predicate, handler);
			event_array.set(handler_key, handler_map);
			xover.listener.set(base_event, event_array);

			if (predicate) {
				if (["mouseout", "mouseleave", "mousemove"].includes(base_event)) {
					xover.listener.on(`mousemove`, function () {
						let target = this && typeof (this.closest) == 'function' && this.closest(predicate);
						if (target) {
							target.custom_events = target.custom_events || new Map();
							target.custom_events.set(`${base_event}::${predicate}`, new xover.listener.Event(`${base_event}::${predicate}`, { ...event.detail }, target));
							let mouseout_handler = function () {
								if (!target.custom_events.has(`${base_event}::${predicate}`)) return;
								target.removeEventListener('mouseleave', mouseout_handler);
								window.dispatchEvent(target.custom_events.get(`${base_event}::${predicate}`));
								target.custom_events.delete(`${base_event}::${predicate}`);
							}
							target.addEventListener('mouseleave', mouseout_handler);
						}
					})
				}
				window.removeEventListener(`${base_event}::${predicate}`, xover.listener.dispatcher);
				window.addEventListener(`${base_event}::${predicate}`, xover.listener.dispatcher/*, options*/);
			}
		}
		handler.selectors = handler.selectors.distinct()
	},
	writable: true, enumerable: false, configurable: false
});

xover.listener.on('hashchange', function (event) {
	if (location.hash === '#login') return;
	if (!(event instanceof HashChangeEvent && !location.hash)) {
		xover.site.active = location.hash;
	}
});

xover.listener.on('render?location.hash', function () {
	let hash = top.location.hash || '#';
	hash = hash.split(/\?/)[0];
	try {
		let target = this.querySelector(hash);
		if (target) {
			target.scrollIntoView()
		}
	} catch (e) {
		console.log(e)
	}
})

xover.listener.on('pushstate', function ({ state = {}, old = {} }) {
	//TODO: Explore the case when pushstate occurs (since it just won't navigate away)
	//let origin = new xover.URL(state.origin);
	//let target = new xover.URL(top.location);
	//if (origin.pathname != target.pathname) {
	//    let dialog = xover.dom.createDialog(target);
	//    //target_document.render(document.body);
	//}
	if (state.hash == old.hash) return;
	if (typeof HashChangeEvent !== "undefined") {
		window.dispatchEvent(new HashChangeEvent("hashchange"));
		return;
	}

	try {
		window.dispatchEvent(new Event("hashchange"));
		return;
	} catch (error) {
		const ieEvent = document.createEvent("Event");
		ieEvent.initEvent("hashchange", true, true);
		window.dispatchEvent(ieEvent);
	}
});

xover.listener.on('beforeHashChange', function (new_hash, old_hash) {
	new_hash = (new_hash || window.location.hash);
	if (new_hash !== '#' && (document.getElementById(new_hash.substr(1))/* || (new_hash in xover.stores)*/)) {
		event.preventDefault();
		document.getElementById(new_hash.substr(1)).scrollIntoView()
	}
})

xover.listener.on('blur::[xo-scope][type=search]', async function () {
	let value = this.getAttributeNode("value");
	if (this.value != value) {
		this.value = value
	}
}, true)

xover.listener.on('keyup', async function (event) {
	if (event.keyCode == 27) {
		let first_alert = document.querySelector("[role='alertdialog']:last-of-type");
		first_alert && first_alert.remove();
	}
})

xover.listener.on(['pageshow', 'popstate'], async function (event) {
	// `manifest-ready` is intentionally early so stores can be created during
	// initialization.  Navigation, however, must wait for the whole initial
	// render pass; otherwise it races its own replacements/transplants.
	await xover.init();
	event.type == 'popstate' && document.querySelectorAll(`[role=alertdialog],dialog`).toArray().remove();
	if (history.state && event.type !== 'popstate') delete history.state.active;
	let hash = top.location.hash || '';
	//hash = hash.split(/\?/)[0];
	if (hash && !document.querySelector(`[id="${hash.split(/^#/)[1]}"]`)) {
		xover.site.seed = (history.state || {}).seed || hash || '#';
	}
	//xover.waitFor(location.hash || document.firstElementChild, 10000).then(target => target.dispatch('scrollIntoView'));
	if (event.defaultPrevented) return;
	xover.site.searchParams.render();
	if (xover.session.status == 'authorizing') xover.session.status = null;
	xover.session.store_id = xover.session.store_id;
	if (event.type == 'popstate' || event.persisted) {
		await xover.site.sections.render()
	}
	//let item;
	//try {
	//    item = document.querySelector(`${(location.hash || '').replace(/^#/, '') && location.hash || ''}:not([xo-source],[xo-stylesheet],[xo-store])`);
	//} catch (e) { }
	//if (!item) {
	//    xover.site.seed = (event.state || {}).seed || (history.state || {}).seed || event.target.location.hash;
	//}
})

xover.listener.on(['pushstate', 'pageshow', 'popstate'], async function ({ state = history.state, old = {} }) {
	//let diff = xover.json.difference(state, old);
	//delete diff["position"];
	//let old_value = null;
	//for (let [key, input] in Object.entries(diff)) {
	//    window.dispatchEvent(new xover.listener.Event(`change::#site:${key}`, { attribute: key, value: input, old: old_value }, { tag: `site:${key}` }));
	//    xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:${key}')]`)).forEach(([el]) => el.render());
	//}
	if ((xover.session["site:position"] || xover.site.position) != xover.site.position) {
		window.dispatchEvent(new xover.listener.Event(xover.session["site:position"] < xover.site.position ? 'navigatedForward' : 'navigatedBack', {}, xover.site));
	}
	xover.session["site:position"] = xover.site.position;
	xover.subscribers.evaluate()
})

xover.listener.on('popstate', async function (event) {
	if (!history.state) {
		window.scrollTo({
			top: 0,
			behavior: 'smooth'
		});
	}
	xover.site.initialize();
	history.scrollRestoration = xover.site.scrollRestoration;
})

xover.listener.keypress = {};
xover.mimeTypes = {};
xover.mimeTypes["css"] = "text/css"
xover.mimeTypes["doc"] = "applicaton/msword"
xover.mimeTypes["html"] = "text/html"
xover.mimeTypes["htm"] = "text/html"
xover.mimeTypes["jpg"] = "image/jpeg"
xover.mimeTypes["jpeg"] = "image/jpeg"
xover.mimeTypes["js"] = "application/javascript"
xover.mimeTypes["json"] = "application/json"
xover.mimeTypes["map"] = "text/plain"
xover.mimeTypes["pdf"] = "application/pdf"
xover.mimeTypes["png"] = "image/png"
xover.mimeTypes["resx"] = "text/xml,application/xml,application/octet-stream,text/microsoft-resx"
xover.mimeTypes["svg"] = "application/svg+xml,image/svg+xml"
xover.mimeTypes["text"] = "text/plain"
xover.mimeTypes["xml"] = "text/xml,application/xml"
xover.mimeTypes["xsd"] = "text/xml,application/xml"
xover.mimeTypes["xsl"] = "text/xml,application/xml,text/xsl,application/xslt+xml"
xover.mimeTypes["xslt"] = "text/xml,application/xml,text/xsl,application/xslt+xml"

xover.Manifest = function (manifest = {}) {
	function hasMatchingStructure(input, template) {
		// Check if both objects are of type 'object'
		if (typeof template !== 'object' || typeof input !== 'object') {
			return false;
		}

		for (const key in input) {
			// Check if the key exists in the JSON object
			if (!(key in template)) {
				return false;
			}

			//const jsonValue = template[key];
			//const templateValue = input[key];

			//// Check if the types match
			//if (typeof jsonValue !== typeof templateValue) {
			//    return false;
			//}

			//// Recursively check nested objects/arrays
			//if (typeof jsonValue === 'object' && typeof templateValue === 'object') {
			//    if (!hasMatchingStructure(jsonValue, templateValue)) {
			//        return false;
			//    }
			//}
		}

		return true;
	}

	manifest["sources"] = new Proxy(manifest["sources"] || {}, {
		get: function (self, key) {
			let source;
			if (key === Symbol.iterator) {
				return function* () {
					for (const k of Object.keys(self)) {
						yield [k, self[k]];
					}
				};
			} else if (key === 'toJSON') {
				return { ...self }
			} else if (typeof self[key] === 'function') {
				let fn = self[key].bind(self);
				return key !== 'get' ? fn : function (...args) {
					let result = fn.apply(self, args);
					if (!result) {
						self.set.bind(self)(args[0], new xover.Source(args[0]).document);
						result = fn.apply(self, args);
					}
					return result
				}
			} else if (Object.hasOwn(self, key) || key in self) {
				source = self[key];
				if (typeof (source) == 'function') {
					return source;
				}
				if (typeof (source) === 'string' && source.match(/\$[\&\d]/) && key[0] !== '^') {
					source = xover.json.evaluate.call(new RegExp(/\$[\&\d]/, "gi"), key, source)
				}
				return source;
			}
			source = Object.keys(self).reverse().find(manifest_key => key[0] == '#' && manifest_key[1] && manifest_key === '#' + xover.URL(key.substring(1))?.pathname.slice(location.pathname.length) || manifest_key[0] === '^' && key.matches(manifest_key));
			if (/^\^/.test(source)) {
				source = xover.json.evaluate.call(new RegExp(source, "gi"), self[source], key)
				self[key] = source
			} else if (source) {
				source = self[source];
			} else if (key.indexOf(".") != -1) {
				source = key;
			}
			return source;
		},
		set: function (self, key, value) {
			self[key] = value;
			return true;
		},
		has: function (self, key) {
			if (Object.hasOwn(self || {}, key)) {
				if (self[key] === true) return (key in xover.sources.defaults);
				return !([null, false, undefined].includes(self[key]));
			}
			return Object.keys(self || {}).some(manifest_key =>
				manifest_key[0] === '^'
				&& key.match(new RegExp(manifest_key, "i"))
				&& self[manifest_key] !== null
				&& self[manifest_key] !== undefined
				&& self[manifest_key] !== false
			);
		}
	});

	let base_manifest = {
		"server": {},
		"session": {},
		"site": {},
		"sources": {},
		"start": [],
		"state": {},
		"spaces": {},
		"settings": {}
	}
	if (manifest && !hasMatchingStructure(manifest, base_manifest)) {
		throw (`Manifest has an invalid structure`);
	}
	let _manifest = Object.assign(base_manifest, manifest);

	Object.setPrototypeOf(_manifest, xover.Manifest.prototype);
	//Object.defineProperty(_manifest["state"], 'refresh', {
	//    value: function () {
	//        for (let [key, script] of Object.entries(xover.manifest.state || {})) {
	//            try {
	//                xover.state[key] = xover.state[key] || eval(`\`${script}\``);
	//            } catch (e) {
	//                console.error(e)
	//            }
	//        }
	//    }
	//})
	//Object.defineProperty(_manifest["session"], 'refresh', {
	//    value: function () {
	//        for (let [key, script] of Object.entries(xover.manifest.session || {})) {
	//            try {
	//                xover.session[key] = xover.session[key] || eval(`\`${script}\``);
	//            } catch (e) {
	//                console.error(e)
	//            }
	//        }
	//    }
	//})

	return _manifest;
}

Object.defineProperty(xover.Manifest.prototype, 'init', {
	value: function () {
		this.init.initializing = this.init.initializing || xover.delay(1).then(async () => {
			try {
				await xover.modernize();
				for (let link of [...document.querySelectorAll('link[rel="xover-manifest"]')]) {
					let url = xover.URL(link.getAttribute("href"), undefined, { headers: { Accept: "*/*" } });
					try {
						let manifest = await xover.fetch.json(url).catch(e => console.error(e));
						xover.json.combine.call(xover.manifest, manifest);
					} catch (e) {
						console.error(e);
					}
				}
				xover.manifest = new xover.Manifest(xover.manifest);
				this.init.status = 'initialized';
				return Promise.resolve()
			} catch (e) {
				return Promise.reject(e)
			}
		}).catch(e => {
			return Promise.reject(e);
		}).finally(() => {
			this.init.initializing = undefined;
		});
		return this.init.initializing;
	},
	writable: true, enumerable: false, configurable: false
});

Object.defineProperty(xover.Manifest.prototype, 'getSource', {
	value: function (key) {
		if (instanceOf.call(key, Node)) {
			for (let [manifest_key, value] of Object.entries(xover.manifest.sources).reverse()) {
				if (key.matches(manifest_key)) {
					return value;
				}
			}
			return key;
		} else {
			return Object.hasOwn(xover.manifest.sources, key)
				? xover.manifest.sources[key]
				: key;
		}
	},
	writable: true, enumerable: false, configurable: false
});

Object.defineProperty(xover.Manifest.prototype, 'getSourceKey', {
	value: function (key) {
		if (!Object.hasOwn(xover.manifest.sources, key)) return key;
		let manifest_key = xover.manifest.sources[key];
		return typeof (manifest_key) == 'object' && manifest_key !== null
			|| typeof (manifest_key) == 'string' && manifest_key[0] !== '#'
			|| typeof manifest_key === 'boolean'
			|| manifest_key === null
			? key
			: xover.manifest.getSourceKey(manifest_key);
	},
	writable: true, enumerable: false, configurable: false
});

Object.defineProperty(xover.Manifest.prototype, 'getSourceKeys', {
	value: function (key) {
		let set = this instanceof Set ? this : new Set();
		set.add(key);
		if (!Object.hasOwn(xover.manifest.sources, key)) return set;
		let manifest_key = xover.manifest.sources[key];
		if (typeof (manifest_key) == 'string' && manifest_key[0] === '#' && !set.has(manifest_key)) {
			return xover.manifest.getSourceKeys.call(set, manifest_key);
		}
		return set;
	},
	writable: true, enumerable: false, configurable: false
});

const originBoundContinuations = new WeakSet();
Object.defineProperty(xover.Manifest.prototype, 'getSettings', {
	value: function (input, ...config_names) { //returns array of values if config_name is sent otherwise returns entries
		if (this instanceof xover.Manifest && !Object.entries(this.settings || {}).length) return [];
		let url = instanceOf.call(input.url, xover.URL) && input.url || instanceOf.call(input, xover.URL) && input || xover.URL(input instanceof URL && input.toString() || (input.ownerDocument || input).url);// || input
		let tags = new Set([
			...xover.manifest.getSourceKeys(input.tag || input),
			...(input && input.tags || [])
		]);
		if (input instanceof xover.Store) {
			tags = new Set([...tags, ...xover.manifest.getSourceKeys(input.tag)].filter(Boolean))
		}
		let settings = Object.entries(this.settings || xover.manifest.settings || {}).filter(([full_key, value]) => full_key.split(/\|\|/g).some(key => {
			try {
				// An external link may use settings explicitly declared for its origin.
				// Host-independent rules such as "~.asp" belong to the originating app.
				if (originBoundContinuations.has(url) && (!/^https?:\/\//i.test(key) || new URL(key).origin !== url.origin)) return false;
					const tag_wildcard = key.match(/^#?([^:]+):\*$/);
					if (tag_wildcard) {
						return [...tags].some(tag =>
							typeof tag === 'string' && tag.replace(/^#/, '').startsWith(`${tag_wildcard[1]}:`)
						);
					} else if (this.nodeType && this.matches(key)) {
						return value
					} else if (tags.has(key) || tags.has(`#${key.replace(/^#/, '')}`)) {
						return value;
					} else if (key == url.toString()) {
					return value;
				} else if (key[0] == '#' || key[0] === '^' && key[1] == '#') {
					return (url.hash || '#').matches(key) || [...tags || []].some(tag => tag.matches(key));
				} else if (['^', '~'].includes(key[0])) {
					return url.resource.matches(key)
				} else if (key[0] === '/') {
					return input.matches(key) /*should work either with nodes and strings */
				} else {
					let key_url = xover.cache.manifest.get(key) || new xover.URL(!(input instanceof Node) ? key : '');
					//if (location.origin == key_url.origin) { //removes current folder so it can be evaluated
					//    key_url.href = key_url.pathname.replace(new RegExp("^" + location.pathname), "");
					//}
					xover.cache.manifest.set(key, key_url);
					return value.constructor === {}.constructor
						&& (url.toString().matches(key) ||
							(
								url.protocol == key_url.protocol
							) && (
								!key_url.pathname[1]
								|| url.resource.matches(key_url.resource)
							) && (
								!key_url.hash
								|| url.hash == key_url.hash
								|| url.hash.matches(key_url.hash)
							) && (
								!key_url.searchParams.length ||
								[...key_url.searchParams].every(([key, predicate]) => {
									return !predicate ? url.searchParams.has(key) : url.searchParams.get(key) == predicate
								})
							)
						)
				}
			} catch (e) {
				if (xover.session.debug) {
					console.debug('XOver: manifest settings lookup failed', e);
				}
			}

		}
		)).reduce((config, [key, value]) => { config.push(...Object.entries(value)); return config }, []);
		if (settings.length && config_names.flat().length) {
			settings = settings.filter(([key, value]) => config_names.includes(key)).map(([key, value]) => value.constructor === {}.constructor && Object.entries(value) || value);
			settings = settings.flat();
		}
		//if (settings.length && typeof (xover.manifest.evaluate) == 'function') {
		//    settings = xover.manifest.evaluate(settings);
		//}
		return settings;
	},
	writable: true, enumerable: false, configurable: false
});

Object.defineProperty(xover.Manifest.prototype, 'evaluate', {
	writable: false, enumerable: false, configurable: false,
	value: function (value, context = xover.URL(location.href).href) {
		let result;
		if (value == null) {
			result = value
		} else if ([].constructor === value.constructor) {
			result = [];
			for (let item of value) {
				result.push(this.evaluate(item, context))
			}
		} else if ({}.constructor === value.constructor) {
			result = {}
			for (let key in value) {
				let reg_ex;
				if (/^\^/.test(key)) {
					reg_ex = [context, new RegExp(key, "gi")];
				}
				result[this.evaluate(key, context)] = this.evaluate(value[key], reg_ex || context);
			}
		} else if (typeof (value) == 'string') {
			if (/\$[\d&<]/.test(value) && context instanceof Array) {
				value = context[0].replace(context[1], value)
			}
			if (typeof (value) == 'string' && value.indexOf('${') !== -1) {
				try {
					value = typeof (value.lastIndexOf) == 'function' && value.lastIndexOf('${') == 0 && eval(`(${value.replace(/^\$\{(.*)\}$/, '$1')})`) || eval("`" + value + "`"); /* if value starts with ${ then it will evaluate in sucha a way that it might return an object, otherwise it will evaluate and return a string */
				} catch (e) {
					console.log(`Error evaluating: ${e}`)
				}
			}
			result = value;
		} else {
			result = value;
		}
		return result;
	}
})

xover.manifest = new xover.Manifest();
xover.messages = new Map();
xover.statusCodes = {
	ignored: [404, 499],
	resumable: [401, 409, 412]
};
xover.server = new Proxy({}, {
	get: function (self, key) {
		if (key in self) {
			return self[key]
		}
		let return_value, request, response;
		let handler = (async function (...args) {
			const server_tag = `#server:${key}`;
			if (!(xover.manifest.server && xover.manifest.server[key])) {
				return Promise.reject(`Endpoint "${key}" not configured in manifest`);
			}
			let endpoint = xover.manifest.server[key];
			if (endpoint && endpoint.constructor === {}.constructor) {
				const [route, routeParameters] = Object.entries(endpoint)[0] || [];
				const routeMatch = route && route.match(/^(?:(GET|HEAD|POST|PUT|DELETE|PATCH|OPTIONS|TRACE)\s+)?(.+)$/i);
				const target = routeMatch && routeMatch[2];
				if (target && target.startsWith('server:')) {
					const targetKey = target.slice('server:'.length);
					const query = new URLSearchParams();
					const headers = new Headers();
					for (const [parameter, value] of Object.entries(routeParameters || {})) {
						if (parameter.startsWith('^')) headers.set(parameter.slice(1), value);
						else query.set(parameter, value);
					}
					const delegatedArgs = [query, ...args];
					const method = routeMatch[1];
					if (method || [...headers].length) {
						delegatedArgs.push({ ...(method ? { method: method.toUpperCase() } : {}), headers });
					}
					const targetEndpoint = xover.manifest.server[targetKey];
					if (typeof targetEndpoint !== 'string') {
						throw new Error(`Endpoint "${targetKey}" must resolve to a URL`);
					}
					const delegatedRequest = xover.Request.call(this, targetEndpoint, ...delegatedArgs);
					delegatedRequest.tags.add(`#server:${targetKey}`);
					return delegatedRequest.fetch.call(this === xover.server ? delegatedRequest : this);
				}
			}
			let url;
			let self = this;
			//if (endpoint.constructor === {}.constructor) {
			//    url = new xover.Request(endpoint, ...args);
			//    for (let [key, value] of Object.entries(endpoint)) {
			//        url[key] = value;
			//    }
			//} else if (typeof (endpoint) == 'string') {
			//    url = new xover.URL(endpoint, undefined, xover.manifest.getSettings)
			//}
			url = new xover.URL(`server:${key}`, undefined, xover.manifest.getSettings)
			if (instanceOf.call(this, xover.Request, xover.URL)) {
				let { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } = this.settings || this;
				let inherited_settings = { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal };
				xover.json.combine.call(url.settings, Object.fromEntries(Object.entries(inherited_settings).filter(([, value]) => value !== undefined)));
			}
			request = xover.Request.call(url, endpoint);//, ...args);
			request.apply(args.slice());
			if (self instanceof Request) {
				self.url.request = request;
				request.source = self.source;
				//const { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } = this.settings;
				//settings = { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } || {};
				for (const tag of self.tags) {
					request.tags.add(tag)
				}
				request.target = self.target;
			} else if (self !== xover.server) {
				request.target = self
			}/*else {
                let manifest_settings = xover.json.combine(xover.manifest.getSettings(url));
                let endpoint_settings = xover.json.combine(xover.manifest.getSettings(server_tag));
                xover.json.combine(settings, manifest_settings, endpoint_settings);
            }*/
			if (!new.target && self instanceof xover.Request && self.handlers.length) request.handlers.merge(self.handlers || []);
			request.tags.add(server_tag);
			// Preserve any server contract declared by a delegated endpoint so
			// scoped listeners and settings can be inherited generically.
			if (endpoint && typeof endpoint === 'object') {
				for (const contract of Object.keys(endpoint).filter(key => /^server:[^:*]+$/.test(key))) {
					request.tags.add(`#${contract}`);
				}
			}
			if (self instanceof Request) {
				for (let prop of ['hash', 'username', 'password', 'port', 'searchParams'].filter(prop => self.url[prop])) {//Object.getOwnPropertyNames(URL.prototype).filter(prop => !['href', 'search', 'searchParams', 'origin'].includes(prop) && url[prop] && typeof (url[prop]) )) {
					if (typeof (self.url[prop].entries) == 'function') {
						for (let [key, value] of self.url[prop].entries()) {
							request.url[prop].set(key, value)
						}
					} else {
						request.url[prop] = self.url[prop];
					}
				}
			}
			try {
				let return_value = await request.fetch.call(this, ...args);
				return return_value;
			} catch (e) {
				return Promise.reject(e);
			}
		})

		if (self.hasOwnProperty(key)) {
			Object.defineProperty(self[key], 'fetch', {
				value: function (...args) {
					let settings = args.pop() || {};
					if (settings.constructor === {}.constructor) {
						settings["method"] = 'GET';
					}
					args.push(settings)
					return handler.apply(this, args);
				},
				writable: true, enumerable: false, configurable: false
			});
			Object.defineProperty(self[key], 'post', {
				value: function (...args) {
					let settings = args.pop() || {};
					if (settings.constructor === {}.constructor) {
						settings["method"] = 'POST';
					}
					args.push(settings)
					return handler.apply(this, args);
				},
				writable: true, enumerable: false, configurable: false
			});
			return self[key];
		} else if (!(xover.manifest.server && key in xover.manifest.server)) {
			throw (new Error(`Endpoint "${key}" not configured`));
		} else if (xover.manifest.server[key] === null) {
			return false;
		} else if (!xover.manifest.server[key]) {
			return function () {
				return Promise.reject(`Endpoint "${key}" is configured but has no valid function.`);
			}
		} else {
			return handler;
		}
	}, has: function (self, key) {
		return key in self || key in (xover.manifest.server || {});
	}
})

xover.session = new Proxy({}, {
	get: function (self, key) {
		let return_value;
		if (typeof self[key] === 'function') {
			return self[key];
		}
		if (key in self) {
			return_value = self[key];
			if (!(self[key] instanceof Function) && (history.state || {}).context instanceof Array) {
				history.state.context.push(["session", self, key])
			}
		} else {
			return_value = xover.session.getKey(key);
		}
		if (return_value instanceof Array) {
			for (let prop of ['pop', 'push', 'splice', 'shift', 'unshift', 'remove', 'removeAll']) {
				Object.defineProperty(return_value, prop, {
					value: function () {
						let result = Array.prototype[prop].apply(return_value, arguments);
						xover.session[key] = return_value;
						return result;
					}, writable: true, enumerable: true, configurable: false
				})
			}
		}
		return_value = return_value != undefined ? return_value : xover.manifest.session[key];
		if (typeof (return_value) == 'string' && return_value.indexOf("${") != -1) {
			return_value = eval(`\`${return_value}\``);
		}
		return return_value;
	},
	set: async function (self, key, new_value) {
		let old_value = self[key];
		let has_stored_value = typeof (Storage) !== "undefined" && sessionStorage.getItem(key) !== null;
		if (old_value === undefined && has_stored_value) {
			old_value = xover.session.getKey(key);
		}
		if (old_value === new_value && !(new_value === undefined && has_stored_value)) return old_value;
		let before = new xover.listener.Event(`beforeChange::#session:${key}`, { attribute: key, value: new_value, old: old_value }, this);
		window.dispatchEvent(before);
		if (before.cancelBubble || before.defaultPrevented) return;
		xover.session.setKey(key, new_value);
		self[key] = new_value;
		window.dispatchEvent(new xover.listener.Event(`change::#session:${key}`, { attribute: key, value: new_value, old: old_value, tag: `session:${key}` }, this));
		xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'session:${key}')]`)).forEach(([el]) => el.render());
		let subscribers = xover.subscribers.session[key];
		subscribers.evaluate();
		for (let param of xover.listener.params[`session:${key}`] || []) {
			for (let section of xover.site.sections) {
				let stylesheet = section.stylesheet;
				if (!stylesheet) continue;
				if (stylesheet.contains(param)) {
					section.render()
				}
			}
		}

		if (new_value != old_value && ["status"].includes(key)) {
			//await xover.stores.active.render()
			try {
				xover.network.channel.postMessage(new_value);
			} catch (e) {
				console.error(e)
			}
		}
		//if (xover.session.network_id) {
		//    xover.storage.setKey(key, new_value);
		//    xover.storage.setKey(key, undefined);
		//}
		return self[key];
	},
	deleteProperty: function (self, key) {
		xover.session[key] = undefined;
	},
	has: function (self, key) {
		return key in self || key in sessionStorage
	}
})

Object.defineProperty(xover.session, 'getKey', {
	value: function (key) {
		if (typeof (Storage) !== "undefined") {
			let value = JSON.parse(sessionStorage.getItem(key));
			if (!(key in sessionStorage)) {
				return null;
			} else if (value == "null" || value == "undefined") { //Para guardar específicamente null o undefined, se guardarían como texto plano;
				return eval(value);
				//} else if (value && key.indexOf("#") != -1) {
				//    return (xover.xml.createDocument(value, false) || value);
			} else if (key in sessionStorage) {
				return value;
			} else {
				return value; //Se está considerando que si no existe el key, estaría regresando null (si el valor que se quiso guardar fue null, se habría guardado como "null" y se habría atendido en la primer condición). En este caso es mejor definirlo como undefined (no se ha definido)
			}
		} else {
			console.error('Storage is not supported by your browser')
		}
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'setKey', {
	value: function (key, value) {
		if (typeof (Storage) !== "undefined") {
			if (value instanceof Promise) {
				return false;
			} else if (value === undefined) {
				sessionStorage.removeItem(key);
			} else if (value instanceof Attr) {
				sessionStorage.setItem(key, JSON.stringify({ attribute: value.name, value: value.value, target: value.parentNode.getAttribute("xo:id") }));
			} else if ((value instanceof Node || value instanceof xover.Store) && value.toString) {
				sessionStorage.setItem(key, JSON.stringify(value.toString()));
			} else if (value instanceof Node && value.outerHTML) {
				sessionStorage.setItem(key, JSON.stringify(value.outerHTML));
			} else {
				sessionStorage.setItem(key, JSON.stringify(value));
			}
		} else {
			console.error('Storage is not supported by your browser')
		}
	},
	writable: false, enumerable: false, configurable: false
});

const getLoginHost = function () {
	let login = (xover.manifest.server || {}).login;
	return login == null || login === false ? null : xover.URL(login).host;
}

Object.defineProperty(xover.session, 'status', {
	get: function () {
		let host = getLoginHost();
		return host && xover.session[`${host}:status`] || 'unauthorized';
	}
	, set: function (value) {
		let host = getLoginHost();
		if (!host) return;
		if (!value) {
			delete xover.session[`${host}:status`];
		} else {
			xover.session[`${host}:status`] = value;
		}
	}, deleteProperty: function (self, key) {
		let host = getLoginHost();
		if (host) xover.session[`${host}:status`] = null
	}
});

Object.defineProperty(xover.session, 'id_token', {
	get: function () {
		let host = getLoginHost();
		return host ? xover.session[`${host}:authorization`] : undefined;
	}
	, set: function (value) {
		let host = getLoginHost();
		if (!host) return;
		if (!value) {
			delete xover.session[`${host}:authorization`];
		} else {
			xover.session[`${host}:authorization`] = value;
		}
	}
});

Object.defineProperty(xover.session, 'user_login', {
	get: function () {
		let host = getLoginHost();
		return host ? xover.session[`${host}:user_login`] : undefined;
	}
	, set: function (value) {
		let host = getLoginHost();
		if (!host) return;
		if (!value) {
			delete xover.session[`${host}:user_login`];
		} else {
			xover.session[`${host}:user_login`] = value;
		}
	}
});

Object.defineProperty(xover.session, 'authorization', {
	get: function () {
		let host = getLoginHost();
		return host ? xover.session[`${host}:authorization`] : undefined;
	}
	, set: function (value) {
		let host = getLoginHost();
		if (!host) return;
		if (!value) {
			delete xover.session[`${host}:authorization`];
		} else {
			xover.session[`${host}:authorization`] = value;
		}
	}
});

Object.defineProperty(xover.session, 'getCurrentStatus', {
	value: async function () {
		return xover.session.checkStatus();
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'checkStatus', {
	value: async function (settings) {
		if (!(navigator.onLine || 'session' in xover.server)) return xover.session.status;
		let server_status = { "status": xover.session.status };
		let session_handler = 'session' in xover.server && xover.server.session;
		//if (!((xover.manifest.server || {}).session)) {
		//    return Promise.reject(new Error("Session endpoint not configured."));
		//}
		if (typeof (session_handler) === 'function') {
			try {
				server_status = await session_handler();
			} catch (e) {
				server_status = { "status": "unauthorized" }
			}
		}
		return new Promise((resolve, reject) => {
			let current_status = xover.session.status;
			xover.session.updateSession(server_status);
			if (current_status != server_status.status) {
				xover.stores.active.render();
			}
			resolve(server_status["status"]);
		});
	},
	writable: false, enumerable: false, configurable: false
});

xover.listener.on("encodeValue::input[type=password]", function ({ value }) {
	return xover.cryptography.encodeMD5(value);
});

Object.defineProperty(xover.session, 'login', {
	value: async function (username, password, ...args) {
		let login_handler = 'login' in xover.server && xover.server.login;
		if (typeof (login_handler) === 'function') {
			try {
				username = username instanceof HTMLElement ? username.value : username;
				if (password instanceof HTMLElement) {
					let value = password.value;
					let encodedValue = await password.dispatch("encodeValue", { value });
					password = encodedValue !== undefined ? encodedValue : value;
				}
				xover.session.user_login = username;
				xover.session.status = 'authorizing';
				let authorization = `Basic ${btoa(username + ':' + password)}`;
				let { request, response, return_value } = await login_handler(...args, new Headers({ authorization }), (return_value, response, request) => {
					if (request.url.host === xover.URL(xover.manifest.server.login).host) {
						xover.session.id = return_value.id
						xover.session.user_login = username
						xover.session.authorization = authorization
						xover.session.status = 'authorized';
					}
					return { return_value, response, request }
				});
				let login_event = new xover.listener.Event('login', { request, response, return_value }, this);
				window.dispatchEvent(login_event);
				await login_event.detail.returnValue;
				if (xover.site.seed === '#login') {
					window.location = '#'
				} else {
					xover.stores.active.render();
				}
			} catch (e) {
				delete xover.session.id;
				delete xover.session.user_login;
				delete xover.session.authorization;
				delete xover.session.status;
				return Promise.reject(e);
			}
		} else {
			return false;
		}
	}, writable: true, configurable: true
})

Object.defineProperty(xover.session, 'logout', {
	value: async function () {
		let return_value;
		let logout_handler = 'logout' in xover.server && xover.server.logout;
		if (typeof (logout_handler) === 'function') {
			try {
				return_value = await logout_handler.apply(logout_handler, arguments);
			} catch (e) {
				console.error(e);
			}
		} else {
			xover.init();
		}
		let id_token = xover.session.id_token;
		delete xover.session.id;
		delete xover.session.user_login;
		delete xover.session.authorization;
		delete xover.session.status;
		let logout_event = new xover.listener.Event(
			'logout',
			{ id_token },
			this
		);

		window.dispatchEvent(logout_event);
		await logout_event.detail.returnValue;
		return return_value;
	}
	, writable: true, enumerable: false, configurable: true
});

Object.defineProperty(xover.session, 'encodeCredential', {
	value: function (username, password) {
		if (username == null || password == null) return null;
		return `Basic ${btoa(username + ':' + password)}`
	}, writable: true, configurable: true
})

Object.defineProperty(xover.session, 'locale', {
	get() {
		return xover.site.searchParams.get("lang") || this.getKey("locale") || navigator.language
	}
	, set(input) {
		this.setKey("locale", input)
	}
	, enumerable: false
});

Object.defineProperty(xover.session, 'use', {
	value: function (store_id, without_confirmation) {
		if (!(xover.session.store_id == store_id)) {
			if (!without_confirmation && confirm("Change connection?")) {
				xover.session.store_id = store_id;
				xover.session.logout();
			}
		}
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'saveLocation', {
	value: function (key, value) {
		xover.session.setKey("xover.current_location", window.location.pathname.replace(/[^/]+$/, ""));
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'getLocation', {
	value: function () {
		return xover.session.getKey("xover.current_location");
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'setData', {
	value: function (data) {
		if (typeof (Storage) !== "undefined") {
			if (data && data.documentElement) {
				data = data.documentElement.outerHTML;
			}
			xover.session.setKey(location.pathname.replace(/[^/]+$/, "") + "xover.data", data);
		}
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'clearCache', {
	value: function (options) {
		let { auto_reload = true } = (options || {});
		if (typeof (Storage) !== "undefined") {
			//sessionStorage.clear();
			xover.storehouse.sources.then(store => {
				store.clear()
			})
			navigator.serviceWorker && navigator.serviceWorker.getRegistrations().then(function (registrations) {
				for (let registration of registrations) {
					registration.unregister()
				}
			}).then(() => {
				typeof (caches) != 'undefined' && caches.keys()
					.then(cacheNames => {
						return Promise.all(
							cacheNames.map(cacheName => {
								return caches.delete(cacheName)
							})
						)
					}).then(() => auto_reload && window.location.reload(true))
			})
			//xover.stores.clear();

		} else {
			console.error('Storage is not supported by your browser')
		}
	},
	writable: false, enumerable: false, configurable: false
});

navigator.serviceWorker && navigator.serviceWorker.ready.then(registration => {
	if (registration.active) {
		registration.active.postMessage('GET_CACHE_NAME');
	}
});

navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', event => {
	xover.session.cache_name = event.data.cacheName;
});

xover.siteHandler = {
	get: function (self, key) {
		if (typeof (key) !== 'string') return self[key]
		if (!history.state) {
			with ((window.top || window)) {
				//history.replaceState({}, {}, location.pathname + location.search + (location.hash || ''));
				history.replaceState(Object.assign({ position: history.length - 1 }, history.state), {}, location.pathname + location.search + (location.hash || ''));
			}
			xover.session.setKey('lastPosition', self.position);
		}
		if (!instanceOf.call(self[key], Function) && instanceOf.call(history.state.context, Array)) {
			history.state.context.push(["site", self, key])
		}
		return [/*history.state[key], won't work properly*/self[key], xover.manifest.site[key]].coalesce()
	},
	set: function (self, key, input) {
		try {
			xover.site[key];
			let old_value = instanceOf.call(event, HashChangeEvent) ? xover.URL(history.state.origin).hash
				: self[key];
			if (old_value != input && key[0] != '#') {
				let beforeEvent = new xover.listener.Event(`beforeChange::#site:${key}`, { attribute: key, value: input, old: old_value }, { tag: `site:${key}` });
				window.dispatchEvent(beforeEvent);
				if (beforeEvent.cancelBubble || beforeEvent.defaultPrevented) return;
			}

			self[key] = input;
			history.state[key] = input;
			if (['active', 'seed'].includes(key)) {
				let current_hash = location.hash;
				let hash = [xover.manifest.getSettings(self['active'], 'hash').pop(), self['active'], location.hash, ''].coalesce();
				history.replaceState({ ...history.state }, {}, location.pathname + location.search + hash);
				if (current_hash != location.hash) {
					window.dispatchEvent(new Event('hashchange'));
				}
			}
			if (old_value != input && key[0] != '#') {
				window.dispatchEvent(new xover.listener.Event(`change::#site:${key}`, { attribute: key, value: input, old: old_value }, { tag: `site:${key}` }));
				let subscribers = xover.subscribers.site[key];
				subscribers.evaluate();
				xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:${key}')]`)).forEach(([el]) => el.render());
			}
			if (key === 'seed') self['active'] = input;
		} catch (e) {
			console.error(e);
		}
	}
}

xover.site = new Proxy({ ...history.state || {} }, xover.siteHandler)

Object.defineProperty(xover.site, 'initialize', {
	value: function () {
		let new_proxy = new Proxy({ ...history.state }, xover.siteHandler);
		Object.defineProperties(new_proxy, Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(xover.site)).filter(([, func]) => typeof (func["get"]) == 'function' || typeof (func["value"]) == 'function')));
		xover.site = new_proxy;
		xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:')]`)).forEach(([el]) => el.render());
		xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'state:')]`)).forEach(([el]) => el.render());
	}
	, enumerable: true
});

Object.defineProperty(xover.site, 'aspectRatio', {
	get() {
		if (window.innerHeight > window.innerWidth) {
			return 'portrait';
		} else {
			return 'landscape';
		}
	}
	, enumerable: true
});

Object.defineProperty(xover.site, 'width', {
	get() {
		return window.innerWidth
	}
	, enumerable: true
});

Object.defineProperty(xover.site, 'height', {
	get() {
		return window.innerHeight
	}
	, enumerable: true
});

window.addEventListener('resize', function () {
	xover.site.sections.map(el => [el, el.stylesheet]).filter(([, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:width') or starts-with(@name,'site:height') or starts-with(@name,'site:aspectRatio')]`)).forEach(([el]) => el.render());
});

Object.defineProperty(xover.site, 'reference', {
	get() { return ((history.state || {})['reference'] || {}) }
	, set() { throw `State "reference" is readonly` }
	, enumerable: true
});

Object.defineProperty(xover.site, 'location', {
	get() {
		let current_location = { ...Object.fromEntries(Object.entries({ ...location }).filter(([key, value]) => typeof (value) == 'string')) }
		current_location["url"] = current_location["url"] || new URL(location.href);
		return current_location;
	}
	, enumerable: true
});

Object.defineProperty(xover.site, 'meta', {
	get() {
		return new Proxy({}, {
			get: function (self, key) {
				if (key in self) {
					return self[key]
				}
				return (window.document.querySelector(`meta[property="${key}"],meta[name="${key}"]`) || window.document.createElement("p")).getAttribute("content")
			}
		})
	}
	, enumerable: true
});

Object.defineProperty(xover, 'meta', {
	get() {
		return xover.site.meta;
	}
	, enumerable: true
});

Object.defineProperty(xover.site, 'scrollRestoration', {
	get() {
		return 'scrollRestoration' in xover.state && xover.state.scrollRestoration || (document.querySelector('meta[name=scroll-restoration]') || document.createElement('p')).getAttribute("content") || history.scrollRestoration
	}
	, set(value) {
		history.state.scrollRestoration = value;
	}
	, enumerable: true
});

Object.defineProperty(xover.site, 'history', {
	get() { return ((history.state || {})['history'] || []) }
	, set() { throw `State "history" is readonly` }
	, enumerable: true
});

Object.defineProperty(xover.site, 'navigate', {
	value: function (url, options = {}) {
		if (!(url instanceof xover.URL)) {
			url = new xover.URL(url)
		}
		let hashtag = url.hash;
		xover.site.next = hashtag;
		xover.site.seed = hashtag;
		event && event.preventDefault()
	}, writable: false, configurable: false, enumerable: false
});

Object.defineProperty(xover.site, 'hash', {
	get() { return location.hash }
	, set(input) {
		if (input[0] != '#') {
			input = '#' + (input || '');
		}
		input = input[input.length - 1] != '#' ? input : '';
		history.replaceState(Object.assign({ position: history.length - 1 }, history.state, { active: history.state.active }), ((event || {}).target || {}).textContent, location.pathname + location.search + (input || ''));
	}
	, enumerable: false
});

class SearchParams extends URLSearchParams {/*TODO: Revisar este cambio de la IA*/
	constructor(queryString, url) {
		super(queryString);
		// Extend the existing instance so URL.searchParams stays linked to its URL.
		const params = queryString instanceof URLSearchParams ? Object.setPrototypeOf(queryString, new.target.prototype) : this;
		Object.defineProperty(params, 'url', { value: url, writable: true, configurable: true });
		return params;
	}

	get params() { return this; }

	get document() {
		if (this.url === location) return xover.stores.seed.document;
		const source = this.url?.source;
		return source?.url === this.url ? source?.document : undefined;
	}

	static forDocument(document) {
		const source = document?.source;
		const params = source?.url?.searchParams || document?.url?.searchParams;
		if ((source?.document || document) !== xover.stores.seed.document) return params || new URLSearchParams();
		const current = new URLSearchParams(params);
		for (const [name, value] of new URLSearchParams(location.search)) current.set(name, value);
		return current;
	}

	render(param) {
		const document = this.document;
		if (!document) return;
		for (const section of xover.site.sections.filter(section => xover.references.scopeDocument.call(section) === document)) {
			const params = section.stylesheet?.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'searchParams:')]`) || [];
			if (params.some(node => param == null || node.getAttribute('name') === `searchParams:${param}`)) section.render();
		}
	}

	toggle(param, value, else_value) {
		if (this.get(param) != value) this.set(param, value);
		else if (!else_value) this.delete(param);
		else this.set(param, else_value);
	}
	set(param, value, action) {
		return value === null ? this._mutate('delete', [param], action) : this._mutate('set', [param, value ?? ''], action);
	}
	delete(...args) { return this._mutate('delete', args); }
	append(...args) { return this._mutate('append', args); }
	sort() { return this._mutate('sort', []); }

	_mutate(method, args, action = 'push') {
		const previous = this.toString();
		const previousParams = Object.fromEntries(this);
		const param = args[0];
		const previousValue = param == null ? undefined : this.get(param);
		const result = URLSearchParams.prototype[method].apply(this, args);
		if (this.toString() !== previous) {
			const value = param == null ? undefined : this.get(param);
			window.dispatchEvent(new xover.listener.Event('searchParams', {
				param, params: Object.fromEntries(this), previousParams, previousValue, value, action
			}, this));
			this.url?.notifyChange?.({ param, previousValue, value, reason: 'searchParams' });
			this.render(param);
		}
		return result;
	}
}

// Preserve the site's legacy array return value for entries().
class LocationSearchParams extends SearchParams {
	entries() { return [...super.entries()]; }
}

Object.defineProperty(xover.site, 'searchParams', {
	get() {
		const params = new LocationSearchParams(location.search, location);
		xover.listener.on('searchParams', params, function ({ previousParams, action }) {
			const current_state = Object.assign({}, history.state, { active: history.state?.active, prev: { searchParams: previousParams } });
			const searchText = this.toString();
			history[`${action}State`](current_state, {}, location.pathname + (searchText ? `?${searchText}` : '').replace(/=(&|$)/g, '') + (location.hash || ''));
		}, { priority: 1 });
		return params;
	}, enumerable: false
});

Object.defineProperty(xover.site, 'state', {
	get() {
		history.state['state'] = history.state['state'] || {};
		return new Proxy(history.state['state'], {
			get: function (self, key) {
				let return_value;
				if (key in self) {
					return_value = self[key]
					if (!(self[key] instanceof Function) && history.state.context instanceof Array) {
						history.state.context.push(["state", self, key])
					}
				} else if (key in xover.manifest.state) {
					return_value = xover.manifest.state[key];
				} else if (key[0] == '#') {
					self[key] = {};
					return_value = self[key]
				}
				if (typeof (return_value) == 'string' && return_value.indexOf("${") != -1) {
					let formula = return_value;
					history.state.context = history.state.context || [];
					return_value = eval(`\`${return_value}\``);
					for (let [scope, context, scope_key] of history.state.context) {
						xover.subscribers[scope][scope_key].set(xover.subscribers.state[key], formula);
					}
					delete history.state.context;
				}
				return return_value
			}
			, set: function (self, key, input) {
				let old_value = self[key];
				self[key] = input;
				if (old_value != input && key[0] != '#') {
					window.dispatchEvent(new xover.listener.Event(`change::#state:${key}`, { attribute: key, value: input, old: old_value }, { tag: `state:${key}` }));
					xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'state:${key}')]`)).forEach(([el]) => el.render());
					let subscribers = xover.subscribers.state[key];
					subscribers.evaluate();
				}
				history.replaceState(Object.assign({}, history.state), {}, location.pathname + location.search + location.hash);
			}
		});
	}
	, set(input) { history.state['state'] = input }
	, enumerable: true
});

Object.defineProperty(xover, 'state', {
	get() {
		return xover.site.state;
	}, enumerable: true
});

Object.defineProperty(xover.site, 'stylesheets', {
	get() {
		let stylesheets = this.sections.map(section => section.stylesheet).filter(stylesheet => stylesheet);

		Object.defineProperty(stylesheets, 'reload', {
			value: function () {
				xover.site.stylesheets.forEach(stylesheet => stylesheet.source.clear());
				xover.site.sections.render()
			},
			writable: false, enumerable: false, configurable: false
		});
		return stylesheets;
	}, enumerable: true
});

xover.sections = new Set();
const active_store_views = new WeakMap();
Object.defineProperty(xover.site, 'sections', {
	get() {
		let sections = new Proxy(Array.from(xover.sections), {
			get: function (self, key) {
				if (key in self) {
					return self[key]
				} else {
					let [stylesheet_href, store_name] = key.split(/#/);
					let store = store_name && xover.stores['#' + store_name];
					return self.filter(section => (store && section.store == store || !store) && (!stylesheet_href || section.getAttribute("xo-stylesheet") == stylesheet_href))
				}
			}
		});
		Object.defineProperty(sections, 'active', {
			get() {
				let active_element = xover.site.activeElement;
				let active_section = active_element.closest(`[xo-stylesheet]`) || this.filter(section => section.store.tag == xover.site.active).find(section => xover.stores.seed.stylesheets.map(stylesheet => stylesheet.href).includes(section.getAttribute("xo-stylesheet")));
				return active_section;
			}
		});

		Object.defineProperty(sections, 'render', {
			value: async function () {
				// A render may insert descendants that are themselves sections.  Run a
				// snapshot from the outside in so a child never starts from a DOM tree
				// that its ancestor has not finished combining yet.
				const depth = section => {
					let value = 0;
					for (let parent = section.parentElement; parent; parent = parent.parentElement) value++;
					return value;
				};
				const ordered_sections = [...this]
					.filter(section => section.isConnected && section.checkVisibility())
					.sort((left, right) => depth(left) - depth(right));
				for (const section of ordered_sections) {
					if (section.isConnected) await section.render();
				}
				return xover.stores.active.render();
			}, writable: false, configurable: false, enumerable: false
		});
		return sections;
	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'set', {
	value(input, value) {
		let prop;
		if (input instanceof Node) {
			prop = input.name;
			value = input.value
		} else if (typeof (input) === 'string') {
			prop = input
		} else if (input instanceof Array) {
			for (let el of input) {
				this.set(el.name, new Object().push(el.parentNode.getAttribute("xo:id"), el.value))
			}
			return
		} else {
			let entries = Object.entries(input);
			prop = entries[0][0];
			value = value !== undefined ? value : entries[0][1]
		}
		let { prefix, name } = xover.xml.getAttributeParts(prop);
		let active = this.active;
		let site_state = this.state;
		site_state[active] = (site_state[active] || {});
		if (prefix) {
			site_state[active][prefix] = (site_state[active][prefix] || {});
		}
		if (value instanceof Array) {
			if (prefix) {
				site_state[active][prefix][name] = site_state[active][prefix][name] || []
				site_state[active][prefix][name] = value
			} else {
				site_state[active][name] = site_state[active][name] || [];
				site_state[active][name] = value
			}
		} else if (value instanceof Object) {
			if (prefix) {
				site_state[active][prefix][name] = site_state[active][prefix][name] || {}
				site_state[active][prefix][name] = value;
			} else {
				site_state[active][name] = site_state[active][name] || {};
				site_state[active][name] = value;
			}
		} else {
			value = (value !== null && value !== undefined && !(value instanceof Array) ? value.toString() : value);
			if (value === undefined) {
				if (prefix) {
					delete site_state[active][prefix][name]
				} else {
					delete site_state[active][name];
				}
			} else {
				if (prefix) {
					site_state[active][prefix][name] = value
				} else {
					site_state[active][name] = value;
				}
			}
		}

	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'get', {
	value(prop, initial) {
		let { prefix, name } = xover.xml.getAttributeParts(prop);
		let active = this.active;
		let site_state = this.state;
		site_state[active] = (site_state[active] || {});
		let returnValue;
		if (prefix) {
			if (initial) {
				returnValue = (site_state[active][prefix] || {})[name];
				if (returnValue == undefined) {
					xover.site.set(prop, initial)
				}
				(site_state[active][prefix] || {})[name] = initial;
			}
			return (site_state[active][prefix] || {})[name];
		} else {
			if (initial) {
				returnValue = (site_state[active] || {})[name];
				if (returnValue == undefined) {
					xover.site.set(prop, initial)
				}
			}
			return site_state[active][name];
		}
	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'activeCaret', {
	get() {
		let active = this.active;
		let site_state = this.state;
		return (site_state[active] || {})["activeCaret"];
	}
	, set(input) {
		let active = this.active;
		let site_state = this.state;
		site_state[active] = (site_state[active] || {});
		site_state[active]["activeCaret"] = input;
	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'activeElement', {
	get() {
		targetDocument = ((document.activeElement || {}).contentDocument || document);
		let active = this.active;
		let site_state = this.state;
		return targetDocument.querySelector((site_state[active] || {})["activeElement"]) || (document.activeElement || {});
	}
	, set(input) {
		if (input instanceof Node) input = input.selector;
		let active = this.active;
		let site_state = this.state;
		site_state[active] = (site_state[active] || {});
		site_state[active]["activeElement"] = input;
	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'next', {
	get() { return (history.state['next'] || {}) }
	, set(input) { history.state['next'] = input }
	, enumerable: false
});

Object.defineProperty(xover.site, 'seed', {
	get() {
		return (history.state || {})['seed'] || location.hash || '#';//((history.state || {})['seed'] || !document.querySelector(`${(location.hash || '').replace(/^#/, '') && `[id='${(location.hash || '').replace(/^#/, '')}']` || ''}:not([xo-source],[xo-stylesheet],[xo-store])`) && location.hash || '')
	}
	, set(input) {
		if (!history.state['seed']) {
			history.state['seed'] = input; //Initializes seed. Typically when clicked an anchor
		} else if (new xover.URL(history.state['seed']).hash != new xover.URL(input).hash) {
			xover.site.next = input;
			let reference = event && event.srcElement || {};
			let ref_node = reference.scope;
			let prev = [...this["history"]];
			prev.unshift({
				store: (reference.store || {}).tag || null
				, reference: {
					id: (ref_node && ref_node.ownerElement || ref_node instanceof Element && ref_node || document.createElement('p')).getAttribute("xo:id") || null
					, attribute: ref_node instanceof Attr && ref_node.name || null
				}
			});
			let new_state = Object.assign({}, history.state); //If state is not copied, attributes that are not present like "stores", might be lost
			//new_state["position"] = history.state.position++;
			//new_state["scrollableElements"] = {};
			new_state["seed"] = input;
			new_state["history"] = prev;
			new_state["next"] = "";
			new_state["position"] = new_state["position"] + 1;
			xover.session.setKey('lastPosition', new_state["position"]);
			history.pushState(Object.assign({ position: history.length - 1 }, new_state), ((event || {}).target || {}).textContent, (xover.stores[input] || {}).tag);
		}
	}
	, enumerable: true

});

Object.defineProperty(xover.site, 'pushState', {
	value: function (state = {}, href = location.href) {
		let url = new xover.URL(href);
		let seed = url.hash;
		history.pushState({ seed: seed || history.state.seed, hash: url.hash, position: xover.site.position + 1, origin: location.href, ...state }, {}, url.toString());
		for (let key of Object.keys(state)) {
			xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:${key}')]`)).forEach(([el]) => el.render());
		}
	}
	, enumerable: true, writable: false, configurable: false
});

Object.defineProperty(xover.site, 'replaceState', {
	value: function (state = {}, hash = location.href) {
		history.replaceState({ ...history.state, origin: location.href, ...state }, {}, hash);
		for (let key of Object.keys(state)) {
			xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:${key}')]`)).forEach(([el]) => el.render());
		}
	}
	, enumerable: true, writable: false, configurable: false
});

Object.defineProperty(xover.site, 'position', {
	get() { return [(history.state || {})['position'], Number(this.history.length) + 1].coalesce() }
	, set(input) { history.go(input - xover.site.position) }
	, enumerable: true
});

Object.defineProperty(xover.site, 'active', {
	get: function () {
		return (history.state || {}).active || this.seed;
	},
	set: function (tag) {
		const changed = history.state.active === undefined ? true : xover.stores[tag] !== xover.stores.active;
		history.state.active = tag;
		if (changed) {
			// The store renders both its own view and the sections bound to it.
			xover.stores.active.render();
		}
		/*
		let store = xover.stores[tag];
		if (!store) {
				let document = xover.sources[tag];
				store = new xover.Store(document);
		}
		if (store) {
				//this.hash = store.hash;
				store.render().catch(e => {
						tag = tag || '';
						let target = document.querySelector(`[id="${tag.replace(/^#/, "")}"]`);
						return target && target.scrollIntoView();
				});
		} else {
				return Promise.reject(`${tag || "store"} not available`)
		}
		*/
	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'activeTags', {
	get: function () {
		return function (tag) {
			let active_tag = tag || (xover.stores[this.active] || {}).tag || this.active; //se hace de esta manera porque el estado podría guardar como active el tag "#"
			this.state[active_tag] = this.state[active_tag] || {};
			let active_stores = (this.state[active_tag] || {}).active;
			return active_stores || [(xover.stores[this.active] || {}).tag].filter(tag => tag);
		}
	}
	, set: function (input) {
		let self = this;
		let active = self.active;
		let site_state = self.state;
		site_state[active] = (site_state[active] || {});
		site_state[active]["active"] = input;
	}
	, enumerable: false
});

Object.defineProperty(xover.site, 'update', {
	value: function (new_state) {
		if (!new_state) return;
		let new_active = new_state['active'];
		delete new_state['active'];
		for (let prop in new_state) this[prop] = new_state[prop];
		if (new_active) {
			history.state.active = new_active;
			this.active = new_active;
		}
	}
	, writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.site, 'goto', {
	value: function (href, state) {
		xover.site.seed = href;
	}
	, writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.site, 'save', {
	value: function (srcElement) {
		//xover.delay(1).then(() => {
		//srcElement = (srcElement || event && event.srcElement);
		targetDocument = ((document.activeElement || {}).contentDocument || document);
		//if (srcElement && !(srcElement instanceof HTMLElement) || !targetDocument.querySelector('*')) {
		//    return
		//}
		try {
			srcElement = srcElement || targetDocument.querySelector(this.activeElement.selector || 'body');
		} catch (e) {
			console.error(e)
		}
		if (srcElement) {
			this.activeElement = srcElement.selector || srcElement;
			this.activeCaret = xover.dom.getCaretPosition(srcElement);
		}
		history.replaceState(Object.assign({}, history.state), {}, location.pathname + location.search + (location.hash || ''));
	}
	, enumerable: false, configurable: false
});

Object.defineProperty(xover.site, 'restore', {
	value: function (scope) {
		targetDocument = (scope || (document.activeElement || {}).contentDocument || document);
		let scrollableElements = xover.site.getScrollableElements(targetDocument);
		for (let element of scrollableElements) {
			let [, coordinates = { x: 0, y: 0 }] = Object.entries(xover.site.get("scrollableElements", {})).find(([selector, coordinates]) => element.matches(selector)) || [];
			xover.dom.setScrollPosition(element, coordinates);
		}

		let activeElement = xover.site.activeElement;
		if (!activeElement) {
			return;
		}
		xover.dom.triggeredByTab = undefined;
		if (scope && scope.contains(activeElement)) {
			xover.dom.setCaretPosition(activeElement, xover.site.activeCaret);
		}
	}
	, enumerable: false, configurable: false
});

xover.xml = {};
xover.xml.sectionPlans = new WeakMap();
xover.xml.isSyntheticPlaceholder = function (node) {
	return !!(node && node.__xo_synthetic_placeholder);
}
xover.xml.isPlaceholder = function (node) {
	return !!(node && node.nodeType === Node.ELEMENT_NODE
		&& node.localName === "slot" && node.classList.contains("placeholder"));
}
xover.xml.getSlotAttributeDifferences = function (host, declared, rendered, incoming) {
	if (declared.length !== incoming.length || declared.length !== rendered.length) return;
	const changes = [];
	const compare = (before, after, node) => {
		if (Node.prototype.isEqualNode.call(before, after)) return true;
		if (before.nodeType !== Node.ELEMENT_NODE
			|| before.localName !== after.localName || before.localName !== node?.localName
			|| before.namespaceURI !== after.namespaceURI || before.namespaceURI !== node.namespaceURI
			|| before.childNodes.length !== after.childNodes.length || before.childNodes.length !== node.childNodes.length
			|| node.hasAttribute("xo-static") || xover.references.isSection(node)
			|| instanceOf.call(node, CustomElement)
			|| (after.getAttribute("xo-swap") || '').split(/\s+/).includes("self::*")) return false;

		const names = new Set([...before.attributes, ...after.attributes].map(attr => attr.name));
		for (const name of names) {
			const previous = before.getAttributeNode(name);
			const next = after.getAttributeNode(name);
			if (previous?.value === next?.value) continue;
			if (name.startsWith("xo-") || ["id", "name", "type", "slot", "is", "class", "style"].includes(name)
				|| (next || previous).namespaceURI) return false;

			const live = node.getAttributeNode(name);
			if (!next && !live) return false;
			const change = new Map([[live || node, next || after]]);
			change.declaration = previous || before;
			changes.push(change);
		}
		return [...before.childNodes].every((child, index) => compare(child, after.childNodes[index], node.childNodes[index]));
	};
	if (declared.every((node, index) => host.contains(rendered[index]) && compare(node, incoming[index], rendered[index]))) return changes;
};

xover.xml.getDifferences = function (node1, node2, composed = false) {
	const all_differences = [];
	// A template describes the contents of its existing host.  It must reach
	// xml.combine, where its content is applied or attached as a shadow root.
	if (!instanceOf.call(node2, HTMLTemplateElement) && xover.references.scopeChanged(node1, node2)) return [new Map([[node1, node2]])];
	if (this === xover.xml && node1.nodeType === Node.ELEMENT_NODE && node1.hasAttribute("xo-stylesheet")) {
		return all_differences;
	}
	// Compare a component invocation against its declared inputs. Its live
	// children include the composed template and runtime state.
	if (instanceOf.call(node1, CustomElement)
		&& node1.localName === node2.localName
		&& node1.stamp === node2.stamp
		&& !(node2.getAttribute("xo-swap") || '').split(/\s+/).includes("self::*")
		&& node1.attributes.length === node2.attributes.length
		&& [...node1.attributes].every(attr => attr.isEqualNode(node2.getAttributeNodeNS(attr.namespaceURI, attr.localName)))) {
		const current = node1.initialChildNodes;
		const incoming = (node2.initialChildNodes || node2).childNodes;
		if (current && current.childNodes.length === incoming.length
			&& [...current.childNodes].every((child, index) => Node.prototype.isEqualNode.call(child, incoming[index]))) {
			return all_differences;
		}
		const slot = node1.defaultSlotContent;
		const projectedChanges = slot && xover.xml.getSlotAttributeDifferences(node1, slot.declared, slot.rendered, incoming);
		if (projectedChanges) return projectedChanges;
	}
	if (node1.isEqualNode(node2)) {
		if (node1.shadowRoot && node2.shadowRoot && !node1.shadowRoot.isEqualNode(node2.shadowRoot)) {
			if (composed) all_differences.push(new Map([[node1, node2]]));
			return all_differences;
		}
		let customComponents = [Node.ELEMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE, Node.DOCUMENT_NODE].includes(node1.nodeType) && Object.keys(xover.components).length && node1.querySelectorAll(Object.keys(xover.components).join(",")) || [];
		for (let component of customComponents) {
			let comparing_component = node2.querySelector(component.selector);
			let initial_nodes = comparing_component && comparing_component.initialChildNodes;
			if (initial_nodes && !initial_nodes.isEqualNode(component.initialChildNodes)) {
				all_differences.push(new Map([[component, comparing_component]]));
			}
		}

		return all_differences;
	}
	let different_scope = xover.mode === "modern"
		? xover.references.signature.call(node1 && node1.nodeType === Node.ELEMENT_NODE && node1.scope || null) !== xover.references.signature.call(node2 && node2.nodeType === Node.ELEMENT_NODE && node2.scope || null)
		: `${(node1.attributes || {})["xo-scope"]}` !== `${(node2.attributes || {})["xo-scope"]}` || node1.hasOwnProperty("scope") && node2.hasOwnProperty("scope") && node1.scope !== node2.scope;
	if (different_scope) {
		all_differences.push(new Map([[node1, node2]]));
		return all_differences;
	}
	if (!node1.isEquivalentNode(node2) || node1.nodeType === node2.nodeType && node1.nodeType === Node.ELEMENT_NODE && ((node2.getAttribute("xo-swap") || '').split(/\s+/g).includes("self::*") || !(node1.stamp === node2.stamp && (node1.getAttribute("id") || node2.getAttribute("id")) == (node2.getAttribute("id") || node1.getAttribute("id"))))) {
		all_differences.push(new Map([[node1, node2]]));
		return all_differences;
	}
    //if (!(node1 && node2 && node1.nodeType === node2.nodeType && node1.nodeName.toLowerCase() === node2.nodeName.toLowerCase() && node1.id === node2.id)) {
    //    all_differences.push(new Map([[node1, node2]]));
    //    return all_differences;
    //}
	//if (node1 === top.document.activeElement || [HTMLSelectElement].includes(node1.constructor)) { //This should be done in the staticMerge function
	//    all_differences.push(new Map([[node1, node2]]));
	//    return all_differences;
	//}
	const attr_differences = !(node1.attributes && node1.isEquivalentNode(node2)) ? [] : [...node1.attributes, ...node2.attributes].map(attr => attr.name).distinct().filter(attr_name => node1.getAttribute(attr_name) != node2.getAttribute(attr_name)).map(attr_name => new Map([[node1.getAttributeNode(attr_name) || node1, node2.getAttributeNode(attr_name) || node2]]));
	// normalizeChildren uses placeholder slots only to align the two trees while
	// merging. They are not part of the response and must not trigger a render.
	const isComparableChild = el => !xover.xml.isPlaceholder(el)
		&& (![Node.TEXT_NODE, Node.COMMENT_NODE].includes(el.nodeType) || el.nodeType === Node.TEXT_NODE && el.value.trim());
	const node1_children = [...node1.childNodes].filter(isComparableChild);
	const node2_children = [...node2.childNodes].filter(isComparableChild);
	if (node1_children.length && node1_children.length == node2_children.length) {
		/*if (node1_children.every((el, ix) => el.constructor == node2_children[ix].constructor || el.nodeName === 'SLOT' || node2_children[ix].localName === 'slot')) {*/
		const child_differences = [...node1_children].map((item, ix) => xover.xml.getDifferences(item, node2_children[ix])).filter(Boolean).flat(Infinity);
		if (attr_differences.length && child_differences.length) {
			all_differences.push(child_differences);
			all_differences.push(attr_differences);
		} else if (attr_differences.length) {
			all_differences.push(attr_differences);
		} else /*if (child_differences.length >= 100) { //TODO: Revisar cuál es la mejor manera de establecer un límite aceptable de cambios
            all_differences.push(new Map([[node1, node2]]));
        } else */if (child_differences.length) {
				all_differences.push(child_differences);
			} else {
				if (xover.session.debug) {
					console.warn(`There are different children ignored`)
				}
			}
		//} else {
		//    all_differences.push(new Map([[node1, node2]]));
		//}
	} else {
		all_differences.push(new Map([[node1, node2]]));
	}
	return all_differences.flat(Infinity);

}

xover.string = {}
xover.string.htmlDecode = function (string) {
	let txt = document.createElement("textarea");
	txt.style.textTransform = 'unset'
	txt.innerHTML = string;
	return txt.value;
}

//xover.string.toHTML = function (string) {
//    string = xover.string.htmlDecode(string);
//    let frag = window.document.createDocumentFragment();
//    let p = window.document.createElement('div');
//    p.innerHTML = string;
//    frag.append(...p.childNodes);
//    return frag;
//}
xover.string.toHTML = function (string = '', ...values) {
	if (string == null) return string;
	if (string.constructor === [].constructor) {
		return xover.string.interpolate(string, values)
	}
	if (typeof (string.match) == 'function' && !string.match(`<[^>]+>`)) {
		return new Text(string)
	}
	let body = new DocumentFragment();
	let html_doc = new DOMParser().parseFromString(string, 'text/html');
	if (!html_doc.head.childNodes.length || !html_doc.body.childNodes.length) {
		//if (html_doc.body.childNodes.length == 1) {
		//    body = html_doc.body.firstElementChild;
		//} else if (html_doc.head.childNodes.length == 1) {
		//    body = html_doc.head.firstElementChild;
		//} else {
		body.append(...html_doc.head.childNodes, ...html_doc.body.childNodes);
		body = body.hasChildNodes() && body || new Text("")
		if (body.childNodes.length == 1) {
			body = body.firstChild;
		}
		//}
	} else {
		body = html_doc
	}
	return body
}

xover.string.interpolate = function (strings, values) {
	const html = strings.reduce((acc, str, i) =>
		acc + str + (i < values.length ? `<!--?slot-${i}-->` : ''), ''
	);

	const fragment = xover.string.toHTML(html);

	// reemplazar comentarios por valores
	const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_COMMENT, null);
	while (walker.nextNode()) {
		const comment = walker.currentNode;
		const match = comment.nodeValue?.match(/^slot-(\d+)$/);
		if (match) {
			const value = values[+match[1]];
			if (Array.isArray(value)) {
				comment.replaceWith(...value.map(v =>
					v instanceof Node ? v : new Text(String(v))
				));
			} else {
				comment.replaceWith(
					value instanceof Node ? value : new Text(String(value))
				);
			}
		}
	}

	// buscar atributos dinámicos como onclick=${fn}
	const elements = fragment.querySelectorAll('*');
	elements.forEach(el => {
		for (const attr of el.attributes) {
			const attrValue = attr.value;
			const match = attrValue?.match(/^<!--\?slot-(\d+)-->$/);
			if (match) {
				const value = values[+match[1]];

				if (attr.name.startsWith('on') && typeof value === 'function') {
					// Evento: asignar directamente
					el[attr.name] = value;
				} else if (typeof value === 'object' && attr.name === 'style') {
					// Estilo en objeto: el.style = { ... }
					Object.assign(el.style, value);
				} else {
					// Atributo normal
					el.setAttribute(attr.name, String(value));
				}

				// Elimina el marcador
				el.removeAttribute(attr.name);
			}
		}
	});

	return fragment.childElementCount === 1 && fragment.childNodes.length === 1
		? fragment.firstChild
		: fragment;
}

xover.string.getFileParts = function (file_name = '') {
	let parts = {}
	parts["extension"] = file_name.lastIndexOf('.') != -1 && file_name.substring(file_name.lastIndexOf('.') + 1) || undefined;
	parts["name"] = file_name.substring(file_name.lastIndexOf('/') + 1)
	parts["path"] = file_name.substring(0, file_name.lastIndexOf('/') + 1)
	return parts;
}

xover.json.isValid = function (input) {
	try {
		return !(input instanceof Node) && input !== undefined && [{}.constructor, [].constructor].includes(JSON.parse(JSON.stringify(input)).constructor)
	} catch (e) {
		return false;
	}
	return true;
}

xover.json.tryParse = function (input) {
	let output;
	if (xover.json.isValid(input) || !input) {
		return input;
	}
	try {
		output = eval(`(${input})`);
	} catch (e) {
		output = eval(`(${JSON.stringify(input && input.value || `${input}`)})`)
	}
	return output;
}

xover.xml.createDocument = function (xml, options = { autotransform: true, mime_type: "text/xml" }) {
	let context = this instanceof Node ? this : window.document;
	let mime_type = options["mime_type"] || "text/xml";
	let result = undefined;
	if (xml instanceof Node) {
		result = document.implementation.createDocument("http://www.w3.org/XML/1998/namespace", "", null);
		result.append(xml.cloneNode(true));
	} else if (xover.json.isValid(xml)) {
		return xover.xml.fromJSON(xml, { mode: 'elements', typed: 'full' })
	} else {
		let sXML = (xml && xml.document || xml || '').toString();
		if (sXML.indexOf('<<<<<<< ') != -1) {
			throw (new Error("Possible unresolved GIT conflict on file."));
		}
		let parser = new DOMParser();
		if (!sXML) {
			result = document.implementation.createDocument("http://www.w3.org/XML/1998/namespace", "", null);
		} else {
			if (xml.namespaceURI && xml.namespaceURI.indexOf("http://www.w3.org") == 0) {
				result = parser.parseFromString(sXML, "text/html");
			} else {
				sXML = sXML.replace(/[\u0000-\u001F]/g, (char) => ['\r', '\n', '\t'].includes(char) && char || '').replace(/\w+="[^"]+[\n\r]+[^"]+"/ig, (attr) => {
					attr = attr.replace(/\r\n/ig, "&#10;");
					attr = attr.replace(/\t/ig, "&#9;");
					return attr
				});
				result = parser.parseFromString(sXML, mime_type);
			}
			if (sXML && result.getElementsByTagName && (result.getElementsByTagName('parsererror').length || 0) > 0) {
				let parsed = xover.xml.parseErrors.call(context, result, sXML, options, context)
				if (parsed && typeof parsed.then == 'function') return parsed
				result = parsed
			}
		}
	}
	if (result instanceof Document) {
		result.settings = result.settings || {}
	}

	//if (options["autotransform"]) {
	if (result.documentElement && !["http://www.w3.org/1999/xhtml", "http://www.w3.org/1999/XSL/Transform"].includes(result.documentElement.namespaceURI)) {
		xover.manifest.getSettings(result, 'stylesheets').reverse().forEach(stylesheet => result.addStylesheet(stylesheet));
	}
	//    // Considerar quitar esta parte de aquí. 
	//    (result.stylesheets || []).filter(stylesheet => stylesheet.role == 'init').forEach(stylesheet => {
	//        if (stylesheet.document.documentElement instanceof Document) {
	//            let new_document = result.transform(stylesheet.document);
	//            if ((((new_document.documentElement || {}).namespaceURI || '').indexOf("http://www.w3.org") == -1)) {
	//                new_document.stylesheets[stylesheet.href].replaceBy(result.createComment('Initialized by ' + stylesheet.href));
	//                /*La transformación no debe regresar un html ni otro documento del estándar*/
	//                result = new_document;
	//            } else {
	//                delete stylesheet["role"];
	//                result.addStylesheet(stylesheet);
	//                console.warn("Initial transformation shouldn't yield and html or any other document from the w3 standard.");
	//            }
	//        }
	//    });
	//}
	return result;
}

xover.xml.parseErrors = function (result, sXML, options, context) {
	let mime_type = options["mime_type"] || "text/xml"
	let strict = options["strict"] || false

	if (!result || !result.getElementsByTagName) return result
	if ((result.getElementsByTagName('parsererror').length || 0) == 0) return result
	if (options.silent) return false

	for (let parsererror of [...result.querySelectorAll('parsererror div, parsererror sourcetext')]) {
		let message = parsererror.nodeName == 'sourcetext'
			? (parsererror.previousSibling && parsererror.previousSibling.textContent || '')
			: (parsererror.textContent || '')

		message = String(message || '').trim()

		// STRICT: no recover, no fallback
		if (strict) {
			if (message) return Promise.reject(message)
			return Promise.reject('XML parsererror')
		}

		// === Tu lógica actual, intacta en espíritu ===

		if (parsererror.nodeName == 'sourcetext') {
			let new_node = parsererror.textContent.replace(/(?<=\<|\s)(\w+):([^\s]+)/g, function (match, prefix, name) {
				let xmlns = context.resolveNS(prefix.replace(/:/, '')) || xover.spaces[prefix.replace(/:/, '')]
				if (xmlns) {
					return `${prefix}:${name} xmlns:${prefix}="${xmlns}"`
				} else {
					return match
				}
			})
			new_node = new_node.replace(/\^/g, '')
			result = xover.xml.createDocument.call(context, new_node, options)
		} else if (String(message).match(/prefix|prefijo/)) {
			let parser_message = parsererror.textContent || '';
			let m = parser_message.match(/\b([\w.-]+):[\w.-]+\s+(?:prefix|prefijo)\s+(?:is|está|esta|no|not)\b/i)
				|| parser_message.match(/(?:prefix|prefijo)\s+["']?([\w.-]+)["']?\b/i);
			let prefix = m && m[1];
			if (/^(?:is|está|esta|no|not|unbound)$/i.test(prefix || '')) prefix = null;
			let namespace = prefix && (context.resolveNS(prefix) || xover.spaces[prefix]) || null
			if (!namespace || sXML.indexOf(` xmlns:${prefix}=`) != -1) {
				let mm = message.match("(error [^:]+):(.+)")
				return Promise.reject(mm ? mm[0] : message)
			}
			sXML = sXML.replace(new RegExp(`(<[^\\s\/\!\?>]+)`), `$1 xmlns:${prefix}="${namespace || ''}"`)
			result = xover.xml.createDocument.call(context, sXML, options)
			return result
		} else if (parsererror.closest("html") && String(message).match(/Extra content at the end of the document/)) {
			message.closest("html").remove()
		} else if (String(message).match(/Extra content at the end of the document/)) {
			let frag = window.document.createDocumentFragment()
			let p = window.document.createElement('p')
			p.innerHTML = xml
			frag.append(...p.childNodes)
			return frag
		} else if (parsererror.closest("html")) {
			if (mime_type == "text/xml") {
				result = xover.xml.createDocument.call(context, sXML, { ...options, mime_type: "text/html" })
				result.selectNodes(`//html[not(body/* or head/*)]`).remove()
			} else {
				return Promise.reject(parsererror.closest("html"))
			}
		} else {
			if (message) {
				let mm = message.match("(error [^:]+):(.+)")
				let out = mm ? mm[0] : message
				console.error(out)
				return Promise.reject(out)
			}
		}
	}
	return result
}

xover.Source = function (tag_name) {
	const tag = tag_name;
	if (!(this instanceof xover.Source)) return new xover.Source(tag);
	this.tags = new Set(tag ? [tag] : []);
	let expiration_ms = function (expiry) {
		if (expiry == null) return null;
		let ms = 0;
		if (typeof (expiry) == 'object') {
			ms += (expiry["d"] || 0) * 1000 * 60 * 60 * 24
			ms += (expiry["h"] || 0) * 1000 * 60 * 60
			ms += (expiry["m"] || 0) * 1000 * 60
			ms += (expiry["s"] || 0) * 1000
			ms += (expiry["ms"] || 0)
		} else {
			ms += expiry * 1000
		}
		return ms
	}
	let self = this;
	let __document;
	const requests = new Set();
	// A source is one logical document. Pagination and auxiliary requests share
	// its contract; URL#contract remains the per-URL request cache.
	let contract = null;
	const rememberRequests = document => {
		if (!(document && document.nodeType === Node.DOCUMENT_NODE)) return requests;
		document.request && requests.add(document.request);
		return requests;
	};
	Object.defineProperty(this, 'requests', {
		get: function () {
			return rememberRequests(__document);
		},
		enumerable: false,
		configurable: true
	});
	Object.defineProperties(this, {
		contract: {
			get: function () {
				return contract;
			},
			enumerable: false,
			configurable: true
		},
		parameters: {
			get: function () {
				return this.contract && this.contract.parameters || [];
			},
			enumerable: false,
			configurable: true
		}
	});
	Object.defineProperty(this, 'setContract', {
		value: function (value) {
			if (value) contract = value;
			return contract;
		},
		enumerable: false,
		configurable: true
	});
	if (!this.hasOwnProperty("tag")) {
		Object.defineProperty(this, 'tag', {
			value: tag,
			writable: false, enumerable: false, configurable: false
		});
	}
	let __url;
	Object.defineProperty(this, 'url', {
		get: function () {
			if (!__url) this.url = xover.Request.call(this.target, this.tag).url;
			return __url;
		},
		set: function (input) {
			if (input == null) {
				__url = undefined;
				return __url;
			}
			__url = instanceOf.call(input, xover.URL) ? input : xover.URL(input);
			if (__url.source !== this) {
				Object.defineProperty(__url, 'source', { value: this, configurable: true });
			}
			return __url;
		},
		enumerable: false,
		configurable: true
	});

	if (!this.hasOwnProperty("delete")) {
		Object.defineProperty(this, 'delete', {
			value: function () {
				delete xover.sources[tag];
			},
			writable: false, enumerable: false, configurable: false
		});
	}

	if (!this.hasOwnProperty("reload")) {
		Object.defineProperty(this, 'reload', {
			value: async function () {
				this.clear()
				await this.ready;
				return this;
			},
			writable: false, enumerable: false, configurable: false
		});
	}

	if (!this.hasOwnProperty("clear")) {
		Object.defineProperty(this, 'clear', {
			value: function () {
				this.relatedDocuments.forEach(document => document.replaceContent());
				this.document.replaceContent();
				return this.document;
			},
			writable: false, enumerable: false, configurable: false
		});
	}

	Object.defineProperty(this, 'target', {
		enumerable: true,
		get: function () {
			return this.document;
		}
	});

	Object.defineProperty(this, 'document', {
		enumerable: true,
		get: function () {
			if (!__document) this.document = xover.getSource.call(xover.sources, this.tag);
			return __document;
		},

		set: function (document) {
			if (!instanceOf.call(document, Node)) {
				document = xover.xml.createDocument();
			}
			if (__document && document !== __document) {
					document = __document.replaceBy(document);
				}
				__document = document;
				if (!__document.source) {
				Object.defineProperty(__document, 'source', {
					value: this,
					writable: false,
					enumerable: false,
					configurable: true
				});
			}
			return __document;
		}
	});

	Object.defineProperty(this, 'contains', {
		value: function (node) {
			return !!(node && (self === node || __document === node || __document && __document.contains(node)));
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'childNodes', {
		get: function () {
			return this.document.childNodes;
		}
	})

	//Object.defineProperty(this, 'progress', {
	//    get: function () {
	//        return _progress
	//    }, set: function (input) {
	//        _progress = input;
	//        window.dispatchEvent(new xover.listener.Event('progress', { percent: _progress, document: __document, source: self }, self));
	//    }
	//});

	this.state = new Proxy({}, {
		get: function (target, name) {
			return target[name];
		},
		set: function (target, name, value) {
			target[name] = value
		}
	})

	let store = this;
	let _store_stylesheets = [];
	let render_manager = new Map()
	Object.defineProperty(this, 'render', {
		value: async function (target) {
			await xover.ready;
			let progress;
			let tag = self.tag;
			const context = target && target.constructor === Object ? target : { target };
			target = context.target;
			render_manager.set(target, render_manager.get(target) || xover.delay(1).then(async () => {
				//if (xover.stores.seed === self && !xover.site.sections[tag].length) {
				//    progress = xover.sources['loading.xslt'].render({ action: "append" });
				//}
				let active_store = xover.stores.active
				if (active_store instanceof xover.Store && active_store === self) {
					xover.site.hash = self.hash;
				}
				if (!__document.firstChild) {
					await store.fetch();
				}
				let document = __document;
				window.dispatchEvent(new xover.listener.Event('beforeRender', { store: this, tag, document }, this));
				let renders = [];/*TODO: Revisar este cambio de la IA*/
				let sections = !target && xover.site.sections.filter(el => el.store && el.store === self) || [];
				const invocation_source = target && target.getAttributeNode && target.getAttributeNode("xo-stylesheet");
				const invocation_stylesheet = context.document || context.href || invocation_source;
				let stylesheets = invocation_stylesheet
					? [{ ...context, target, href: context.href || invocation_source && invocation_source.value, store: self }]
					: [..._store_stylesheets, ...document.stylesheets].distinct();
				if (sections.length) {
					renders = renders.concat(sections.map(el => el.render()));
				}
				if (stylesheets.length && !invocation_stylesheet) {
					stylesheets = stylesheets.map(stylesheet => Object.fromEntries(Object.entries(xover.json.fromAttributes(stylesheet.data)).concat([["document", stylesheet.document], ["store", tag]])));
					if (target) {
						for (let stylesheet of stylesheets) {
							stylesheet.srcElement = target;
						}
					}
				}
				if (stylesheets.length) renders = renders.concat(document.render(stylesheets));
				renders = await Promise.all(renders);
				if (!renders.length) {
				renders = [await document.render({ target, store: self })].flat();
				}
				return renders;
			}).then((renders) => {
				window.dispatchEvent(new xover.listener.Event('domLoaded', { targets: renders }, this));
				return renders.flat().filter(el => el)
			}).catch((e) => {
				let tag = self.tag;
				e = e || {}
				if (e instanceof Response || e instanceof Node || e instanceof Error || typeof (e) === 'string') {
					if ([401].includes(e.status) && e.statusText) {
						console.error(e.statusText)
					} else {
						return Promise.reject(e);
					}
				} else {
					//e = e instanceof Error && e || e.message || e || `Couldn't render store ${tag}`
					return Promise.reject();
				}
			}).finally(async () => {
				//xover.site.restore();
				render_manager.delete(target);
				progress = await progress || [];
				progress.forEach(item => item.remove());
			}));
			return render_manager.get(target);
		},
		writable: true, enumerable: false, configurable: false
	});
	return this
}

for (let prop of ['$', '$$', 'normalizeNamespaces', 'querySelector', 'querySelectorAll', 'selectSingleNode', 'selectNodes', 'select', 'single', 'selectFirst', 'evaluate', 'getStylesheets', 'createProcessingInstruction', 'firstElementChild', 'insertBefore', 'resolveNS', 'xml', 'ready', 'relatedDocuments', 'href', 'pathname', 'resource', 'settings', 'tag']) {
	Object.defineProperty(xover.Source.prototype, prop, {
		get: function () {
			return this.document[prop];
		},
		set: function (input) {
			return this.document[prop] = input;
		}
	})
}

Object.defineProperty(xover.Source.prototype, `fetch`, {
	get: function () {
		const self = this;
		return function (...args) {
			if (self.fetching) return self.fetching;
			// Defer execution one microtask so `fetching` is visible to listeners
			// before beforeFetch is dispatched.
			self.fetching = Promise.resolve().then(() => (async function () {
			let target = this === self || !this ? self.document : this;
			let document = self.document;
			let response, request;
			try {
				//let source_event = new xover.listener.Event('beforeFetch', { source: self, document, url: self.url }, self);
				//window.dispatchEvent(source_event);
				//await source_event.detail.returnValue;
				//if (source_event.cancelBubble || source_event.defaultPrevented) return;
				let url = self.url.clone();
				request = url.request.call(target);
				request.source = document.source || self;
				request.target = target;
				for (const tag of self.tags) request.tags.add(tag);
				response = await request.fetch.call(target, ...args);
				for (const tag of request.tags) self.tags.add(tag);
				if (target === document) self.url.appliedHref = request.url.appliedHref;
				let applied_request = xover.requests.get(target) || request;
				for (const tag of applied_request.tags) self.tags.add(tag);
				return Promise.resolve(response);
			} catch (e) {
				//if (!e) {
				//	return Promise.reject(e);
				//}
				//window.dispatchEvent(new xover.listener.Event('failure', { tag, response: e, request }, this));

				////let document = e.document;
				////let targets = []
				////if (e.status != 404 && document && document.render) {
				////    targets = await document.render();
				////    if (!(targets && targets.length)) {
				////        return Promise.reject(e)
				////    }
				////} else {
				if (!document.firstChild && e && e.name !== 'AbortError') {
					let content = document.createComment(`ack:${e.statusText || e.name || e.status || "error"}`);
					document.replaceContent(content);
				}
				return Promise.reject(e);
				//}
			} finally {
				delete self.fetching;
				if (!target) return;
				let document = [Node.DOCUMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(target.nodeType) ? target : target.ownerDocument;
				for (section of xover.site.sections.filter(section => [target, document].includes(section.store) || [target, document].includes(section.source))) {
					section.render()
				}
			}
			}).call(this));
			return self.fetching;
		}
	}
});
class HybridMap {
	constructor() {
		this.primitiveMap = new Map(); // For strings (and other primitives if needed)
		this.objectMap = new WeakMap(); // For JSON objects and DOM Nodes
	}
	//function hashObject(obj) {
	//    return JSON.stringify(Object.entries(obj).sort());
	//}

	_isObject(key) {
		return key !== null && (typeof key === 'object' || typeof key === 'function');
	}

	set(key, value) {
		if (this._isObject(key)) {
			this.objectMap.set(key, value);
		} else {
			this.primitiveMap.set(key, value);
		}
	}

	get(key) {
		return this._isObject(key) ? this.objectMap.get(key) : this.primitiveMap.get(key);
	}

	has(key) {
		return this._isObject(key) ? this.objectMap.has(key) : this.primitiveMap.has(key);
	}

	delete(key) {
		return this._isObject(key) ? this.objectMap.delete(key) : this.primitiveMap.delete(key);
	}
}

xover.getSource = function (key) {
	let self = this;
	const physicalResource = typeof (key) === 'string' && key.startsWith('~/');
	const manifest_source = typeof (key) === 'string' && !physicalResource ? xover.manifest.getSource(key) : key;
	let manifest_key = typeof (key) === 'string' && !physicalResource ? xover.manifest.getSourceKey(key) : key;
	const mapped = manifest_source !== key;
	if (manifest_source === true) {
		const normalized_key = xover.normalizeKey(key);
		if (self.has(normalized_key)) return self.get(normalized_key);
		self.set(normalized_key, xover.sources.defaults[key]);
		return self.get(normalized_key);
	}
	if (manifest_source === false || manifest_source === null) {
		return null;
	}
	manifest_key = physicalResource
		? xover.sources.caseSensitive ? manifest_key.trim() : manifest_key.trim().toLowerCase()
		: xover.normalizeKey(manifest_key);
	if (self.has(manifest_key)) {
		let document = self.get(manifest_key);
		document.source && document.source.tags.add(key);
		if (typeof key === 'string' && key !== manifest_key) {
			self.set(xover.normalizeKey(key), document);
		}
		return document;
	}
	if (manifest_source === "default") {
		let source = xover.sources.defaults[key];
		return source;
	} else if (mapped && typeof (manifest_source) === 'string') {
		let source = xover.sources[manifest_source];
		if (instanceOf.call(source, Document, DocumentFragment)) {
			source.source && source.source.tags.add(key);
			self.set(manifest_key, source);
			return source;
		}
	}
	const template = !mapped && typeof key === 'string' && window.document.getElementById(key.replace(/^#/, ''));
	let document = xover.xml.createDocument(template instanceof HTMLTemplateElement ? template : undefined);
	//document.observe({ childList: true });
	self.set(manifest_key, document);
	let source = new xover.Source(key);
	source.document = document;
	self.set(manifest_key, source.document);
	return source.document;
}

xover.normalizeKey = function (key) {
	if (typeof (key) !== 'string') return key;
	key = `${key}`.trim();
	if ((existsFunction(key))) {
		return key
	}
	if (key.indexOf(".") != -1) {
		key = xover.URL(key).pathname;
	}
	return xover.sources.caseSensitive ? key : key.toLowerCase();
}

xover.sources = new Proxy(new Map(), {
	get: function (self, key) {
		if (!key || key === "null") return null;
		if (typeof self[key] === 'function') {
			let fn = self[key].bind(self);
			return key !== 'get' ? fn : function (...args) {
				if (typeof args[0] === 'string') return xover.sources[args[0]];
				let result = fn.apply(self, args);
				if (!result) {
					let source = new xover.Source(args[0]);
					self.set(xover.normalizeKey(args[0]), source.document);
					result = fn.apply(self, args);
				}
				return result;
			};
		}
		if (key.indexOf('{$') != -1) {
			key = xover.json.evaluate.call(xover, key);
		};
		if (key.indexOf('{$') != -1) return null;
		let source_key = key;
		const physicalResource = key.startsWith('~/');
		if (!physicalResource && typeof key === 'string') {
			key = xover.manifest.getSourceKey(key);
		}
		if (key in self) {
			return self[key]; //.toLowerCase()
		}
		if (key.indexOf(".") != -1) {
			let manifest_key = physicalResource ? key : xover.manifest.sources[key] || key
			if (typeof (manifest_key) == 'string' && manifest_key !== key) {
				key = manifest_key
			}
			key = xover.URL(key).pathname;
		}
		return xover.getSource.call(self, physicalResource ? source_key : key);
	},
	set: function (self, key, input) {
		if (!key) return false;
		if (key.indexOf(".") != -1) {
			key = xover.URL(key).pathname;
		}
		let normalized_key = xover.normalizeKey(key);
		if (input instanceof xover.Source) {
			input = input.document;
		}
		if (instanceOf.call(input, Node)) {
			if (!input.source) {
				let source = new xover.Source(normalized_key);
				source.document = input; // aquí hace el bind document.source
				input = source.document;
			}

			self.set(normalized_key, input);
			return true;
		}
		let source = new xover.Source(normalized_key);
		source.document = input;
		self.set(normalized_key, source.document);
		return true;
	},
	has: function (self, key) {
		if (!key) return false;
		if (key.indexOf(".") != -1) {
			key = xover.URL(key).pathname;
		}
		return key in self || self.has(key.toLowerCase()) || (document.getElementById(key.replace(/^#/, '')) instanceof HTMLTemplateElement) || !!Object.keys(xover.manifest.sources || {}).filter(manifest_key => manifest_key[0] === '^' && key.match(new RegExp(manifest_key, "i")) || manifest_key === key).pop()
	},
	deleteProperty: function (self, key) {
		if (key.indexOf(".") != -1) {
			key = xover.URL(key).pathname;
		}
		let document = xover.sources[key];
		document.replaceContent();
		self.delete(document);
		self.delete(key);
	}
})

Object.defineProperty(xover.sources, 'caseSensitive', {
	configurable: true,
	enumerable: false,
	writable: true,
	value: false
});

Object.defineProperty(xover.sources, 'defaults', {
	value: new Proxy({}, {
		get: function (self, key) {
			if (self.hasOwnProperty(key) && typeof (self[key].cloneNode) == 'function') {
				return self[key].cloneNode(true);
			}
			return self[key];
		}
	}),
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.sources, 'active', {
	get: function () {
		let key = xover.site.active;
		if (key === 'active') {
			this.set(key, new xover.Source(key).document);
		}
		return xover.sources[key];
	}
});

Object.defineProperty(xover.sources, 'seed', {
	get: function () {
		let key = xover.site.seed;
		if (key === 'seed') {
			this.set(key, new xover.Source(key).document);
		}
		return xover.sources[key];
	}
});
//Object.defineProperty(xover.sources, '#', {
//    get: function () {
//        let key = xover.manifest.sources['#'] || xover.site.seed || '#';
//        if (!this.has(key)) {
//            this.set(key, new xover.Source(key).document);
//        }
//        return this.get(key);
//    }
//});

xover.references = {};

xover.references.expand = function (value) {
	if (value == null) return value;
	value = `${value}`;
	if (value.indexOf("{$") == -1) return value;
	return value.replace(/\{\$(state|session):([^\}]*)\}/g, (match, prefix, name) => xover[prefix][name] || match);
}

xover.references.isSection = function (node) {
	return node && node.nodeType === Node.ELEMENT_NODE && (node.hasAttribute("xo-source") || node.hasAttribute("xo-stylesheet") || node.hasAttribute("xo-store"));
}

xover.references.closestSection = function (node) {
	let target = node && node.nodeType === Node.ELEMENT_NODE ? node : node && node.parentNode;
	while (target) {
		if (xover.references.isSection(target)) return target;
		target = target.parentElement || target.host || null;
	}
	return null;
}

xover.references.source = function () {
	let attr = this;
	if (attr && Object.prototype.hasOwnProperty.call(attr, "source")) return attr.source;
	let value = xover.references.expand(attr && attr.value);
	if (!value) return null;
	let selector = null;
	let sourceKey = value;
	if (attr && ["xo-store", "xo-source"].includes(attr.name) && value.indexOf("@") != -1) {
		let parts = value.split("@");
		sourceKey = parts.pop().trim();
		selector = parts.join("@").trim();
	}
	let source = xover.sources[sourceKey];
	return selector ? xover.references.find.call(source, selector) : source;
}

xover.references.find = function (selector) {
	let source = this;
	if (!selector) return source;
	source = instanceOf.call(source, xover.Source) ? source.document : source;
	if (!source) return null;
	return xover.references.cached.call(source, "find", selector, () => {
		if (selector === "." || selector === "self") return source;
		let id = selector.replace(/^#/, "");
		if (typeof (source.selectFirst) == "function") {
			try {
				let node = source.selectFirst(`//*[@xo:id="${id}"]`) || source.selectFirst(`//*[@id="${id}"]`);
				if (node) return instanceOf.call(node, Attr) && node.localName == "id" && node.namespaceURI == xover.spaces["xover"] ? node.ownerElement : node;
			} catch (e) { }
			try {
				let node = source.selectFirst(selector);
				if (node) return node;
			} catch (e) { }
			try {
				if (/^[\w*][^/]*[\[\]@]/.test(selector)) {
					let node = source.selectFirst(`//${selector}`);
					if (node) return node;
				}
			} catch (e) { }
		}
		if (typeof (source.querySelector) == "function") {
			try {
				let node = source.querySelector(selector[0] == "#" ? selector : `[xo\\:id="${id}"],[id="${id}"],${selector}`);
				if (node) return node;
			} catch (e) { }
		}
		return null;
	});
}

xover.references.findAll = function (selector) {
	let source = this;
	source = instanceOf.call(source, xover.Source) ? source.document : source;
	if (Array.isArray(source)) {
		if (!selector || selector === "." || selector === "self") return new NodeSet(...source);
		return new NodeSet(...source.map(node => xover.references.findAll.call(node, selector)).flat());
	}
	if (!source) return new NodeSet();
	if (!selector || selector === "." || selector === "self") return new NodeSet(source);
	return xover.references.cached.call(source, "findAll", selector, () => {
		if (selector.indexOf(",") != -1) {
			let selectors = [];
			let value = "";
			let hasSeparator = false;
			for (let i = 0; i < selector.length; i++) {
				if (selector[i] == "\\" && selector[i + 1] == ",") {
					value += ",";
					i++;
				} else if (selector[i] == ",") {
					selectors.push(value.trim());
					value = "";
					hasSeparator = true;
				} else {
					value += selector[i];
				}
			}
			selectors.push(value.trim());
			if (hasSeparator) return new NodeSet(...selectors.filter(Boolean).map(selector => xover.references.findAll.call(source, selector)).flat());
			selector = value;
		}
		let id = selector.replace(/^#/, "");
		if (typeof (source.select) == "function") {
			try {
				let nodes = source.select(selector);
				if (nodes && nodes.length) return new NodeSet(...nodes);
			} catch (e) { }
		}
		if (typeof (source.selectNodes) == "function") {
			try {
				let nodes = source.selectNodes(selector);
				if (nodes && nodes.length) return new NodeSet(...nodes);
			} catch (e) { }
			try {
				if (/^[\w*][^/]*[\[\]@]/.test(selector)) {
					let nodes = source.selectNodes(`//${selector}`);
					if (nodes && nodes.length) return new NodeSet(...nodes);
				}
			} catch (e) { }
		}
		if (typeof (source.selectFirst) == "function") {
			try {
				let node = source.selectFirst(`//*[@xo:id="${id}"]`) || source.selectFirst(`//*[@id="${id}"]`);
				if (node) return new NodeSet(instanceOf.call(node, Attr) && node.localName == "id" && node.namespaceURI == xover.spaces["xover"] ? node.ownerElement : node);
			} catch (e) { }
		}
		if (typeof (source.querySelectorAll) == "function") {
			try {
				return new NodeSet(...source.querySelectorAll(selector[0] == "#" ? selector : `[xo\\:id="${id}"],[id="${id}"],${selector}`));
			} catch (e) { }
		}
		return new NodeSet();
	});
}

xover.references.cached = function (name, key, resolver) {
	let node = this;
	if (!node || !["object", "function"].includes(typeof (node))) return resolver();
	let prop = `__xo_${name}_cache`;
	let cache = node[prop];
	if (cache && cache.has(key)) return cache.get(key);
	let value = resolver();
	if (!cache) {
		cache = new Map();
		Object.defineProperty(node, prop, {
			configurable: true,
			enumerable: false,
			writable: true,
			value: cache
		});
	}
	cache.set(key, value);
	return value;
}

xover.references.scopeChanged = function (current, incoming) {
	const previous = current && current.scope;
	const next = incoming && incoming.scope;
	if (previous === undefined || next === undefined) return false;
	if (Array.isArray(previous) && Array.isArray(next)) return previous.length !== next.length || previous.some((node, index) => node !== next[index]);
	return previous !== next;
};

xover.references.signature = function () {
	let node = this;
	if (instanceOf.call(node, xover.Source)) node = node.document;
	if (!node) return "";
	if (instanceOf.call(node, Attr)) node = node.ownerElement;
	if (!node) return "";
	let descriptor = Object.getOwnPropertyDescriptor(node, "signature");
	if (descriptor && "value" in descriptor) return descriptor.value;
	if (instanceOf.call(node, Document)) return node.URL || node.documentURI || node.baseURI || "";
	let is_rendered_node = node.ownerDocument && node.ownerDocument.defaultView && node.nodeType === Node.ELEMENT_NODE;
	if (xover.mode === "modern" && is_rendered_node) {
		let name = node.localName || node.nodeName.toLowerCase();
		let id = node.id || "";
		let stamp = node.stamp;
		let stamp_id = stamp !== node && xover.references.signature.call(stamp) || "";
		let scope = node.scope;
		let scope_id = scope !== node && xover.references.signature.call(scope) || "";
		let slot = node.getAttribute("xo-slot") || "";
		let value = `${name}|${id}|${stamp_id}|${scope_id}|${slot}`;
		descriptor = Object.getOwnPropertyDescriptor(node, "signature");
		if (!descriptor || descriptor.configurable) {
			Object.defineProperty(node, "signature", { value });
		}
		return value;
	}
	if (node.nodeType === Node.ELEMENT_NODE) {
		let document_id = node.ownerDocument && (node.ownerDocument.URL || node.ownerDocument.documentURI || node.ownerDocument.baseURI) || "";
		let node_id = node.getAttributeNS(xover.spaces["xover"], "id") || node.id || "";
		return `${document_id}#${node_id || node.nodeName}`;
	}
	return `${node.ownerDocument && (node.ownerDocument.URL || node.ownerDocument.documentURI || node.ownerDocument.baseURI) || ""}#${node.nodeName}`;
}

xover.references.stampDocument = function (stamp) {
	let node = this && this.nodeType === Node.ATTRIBUTE_NODE ? this.ownerElement : this;
	node = node && node.nodeType !== Node.ELEMENT_NODE && !instanceOf.call(node, Document) && node.parentElement || node;
	let stamp_attr = node && node.nodeType === Node.ELEMENT_NODE && node.getAttributeNode("xo-stamp") || null;
	if (!node || !node.nodeType) return null;
	let section = node.closest && node.closest("[xo-stylesheet]") || null;
	let stylesheet = section && section.getAttributeNode("xo-stylesheet") || null;
	let source = stamp || stamp_attr && stamp_attr.source || stylesheet && stylesheet.source || node.ownerDocument && node.ownerDocument.source && node.ownerDocument.source.document || null;
	return instanceOf.call(source, xover.Source) ? source.document : source;
}

xover.references.stampComment = function () {
	let comment = this;
	if (!comment || comment.nodeType !== Node.COMMENT_NODE || comment.data.indexOf("<template") === -1) return null;
	return xover.references.cached.call(comment, "stamp", comment.data, () => {
		let info = xover.xml.createNode(comment.data.replace(/- -/g, '--'));
		let file = info.getAttribute("file");
		let source = file && xover.sources[file] || null;
		source = instanceOf.call(source, xover.Source) ? source.document : source;
		let [, , stamp_id] = comment.data.match(/\bxo:id=(["'])(.*?)\1/) || [];
		let target = stamp_id && source && source.selectFirst && (source.selectFirst(`//*[@xo:id="${stamp_id}"]`) || source.selectFirst(`//*[@id="${stamp_id}"]`));
		return target || source;
	});
}

xover.references.stamp = function () {
	let target_node = this;
	if (!target_node || !target_node.nodeType) return null;
	if (Object.prototype.hasOwnProperty.call(target_node, "stamp")) return target_node.stamp;
	let comment = target_node.nodeType === Node.COMMENT_NODE ? target_node : target_node.previousSibling;
	while (comment && comment.nodeType === Node.TEXT_NODE && !comment.textContent.trim()) {
		comment = comment.previousSibling;
	}
	let comment_stamp = xover.references.stampComment.call(comment);
	if (comment_stamp) {
		Object.defineProperty(target_node, "stamp", { value: comment_stamp, configurable: true });
		return comment_stamp;
	}
	let node = target_node.nodeType === Node.ATTRIBUTE_NODE ? target_node.ownerElement : target_node;
	node = node && node.nodeType !== Node.ELEMENT_NODE && !instanceOf.call(node, Document) && node.parentElement || node;
	if (!node || !node.nodeType) return null;
	if (Object.prototype.hasOwnProperty.call(node, "stamp")) {
		let value = node.stamp;
		if (target_node !== node) Object.defineProperty(target_node, "stamp", { value, configurable: true });
		return value;
	}
	if (instanceOf.call(node, Document)) {
		Object.defineProperty(node, "stamp", { value: node, configurable: true });
		return node;
	}
	let stamp_root = node.closest && node.closest("[xo-stamp],[xo-source]") || null;
	if (stamp_root && stamp_root !== node) {
		let value = stamp_root.stamp;
		Object.defineProperty(node, "stamp", { value, configurable: true });
		if (target_node !== node) Object.defineProperty(target_node, "stamp", { value, configurable: true });
		return value;
	}
	let stamp_attr = node.nodeType === Node.ELEMENT_NODE && node.getAttributeNode("xo-stamp") || null;
	let stamp_value = stamp_attr && stamp_attr.value || "";
	let value;
	if (!stamp_value && node.nodeType === Node.ELEMENT_NODE && node.hasAttribute("xo-source")) {
		let source = xover.references.source.call(node.getAttributeNode("xo-source")) || node.source || null;
		value = instanceOf.call(source, xover.Source) ? source.document : source;
	} else {
		let source = xover.references.stampDocument.call(node);
		if (!stamp_value) {
			value = source;
		} else {
			let stamp_id = stamp_value;
			let target = source && source.selectFirst && (source.selectFirst(`//*[@xo:id="${stamp_id}"]`) || source.selectFirst(`//*[@id="${stamp_id}"]`));
			value = target || source;
		}
	}
	Object.defineProperty(node, "stamp", { value, configurable: true });
	if (target_node !== node) Object.defineProperty(target_node, "stamp", { value, configurable: true });
	return value;
}

xover.references.originSignature = function () {
	let node = this && this.nodeType === Node.ATTRIBUTE_NODE ? this.ownerElement : this;
	if (!node || !node.nodeType) return "";
	let stamp = node.stamp;
	let source_document = xover.references.stampDocument.call(node, stamp);
	let href = source_document && source_document.source && source_document.source.url && source_document.source.url.href
		|| source_document && (source_document.URL || source_document.documentURI || source_document.baseURI) || "";
	return [href, node.localName || node.nodeName, node.id || ""].join("|");
}

xover.references.normalizeOriginSignature = function (signature) {
	let parts = `${signature || ""}`.split("|");
	if (parts.length > 3 && parts[1].startsWith("name=")) return [parts[0], parts.at(-1), ""].join("|");
	return signature || "";
}

xover.references.generatedSource = function () {
	let node = this && this.nodeType === Node.ATTRIBUTE_NODE ? this.ownerElement : this;
	if (!node || !node.nodeType) return null;
	if (node.nodeType === Node.ELEMENT_NODE) {
		let comment = node.previousSibling;
		while (comment && comment.nodeType === Node.TEXT_NODE && !comment.textContent.trim()) {
			comment = comment.previousSibling;
		}
		if (comment && comment.nodeType === Node.COMMENT_NODE && comment.data.indexOf("<template") !== -1) {
			let stamp = comment.stamp;
			if (stamp) return instanceOf.call(stamp, Document) ? stamp : stamp.ownerDocument;
		}
		let stamp = node.stamp;
		if (stamp) return instanceOf.call(stamp, Document) ? stamp : stamp.ownerDocument;
	}
	return null;
}

xover.references.scopeDocument = function () {
	let scope = this && this.scope || null;
	if (instanceOf.call(scope, xover.Source)) return scope.document;
	if (instanceOf.call(scope, Document)) return scope;
	if (instanceOf.call(scope, Attr)) return scope.ownerElement && scope.ownerElement.ownerDocument || null;
	return scope && scope.ownerDocument || null;
}

xover.modeMeta = function (create = false) {
	if (typeof (document) == "undefined") return null;
	let meta = document.querySelector(`meta[name="xo-mode"]`);
	if (!meta && create && document.head) {
		meta = document.createElement("meta");
		meta.setAttribute("name", "xo-mode");
		document.head.appendChild(meta);
	}
	return meta;
}

xover.syncModeMeta = function (mode) {
	let meta = xover.modeMeta(true);
	if (meta) meta.setAttribute("content", mode);
	return mode;
}

xover.resolveMode = function (mode) {
	if (["legacy", "modern"].includes(mode)) return mode;
	let meta = xover.modeMeta();
	mode = meta && meta.getAttribute("content") || null;
	if (["legacy", "modern"].includes(mode)) return mode;
	let script = typeof (document) != "undefined" && (document.currentScript || [...document.scripts].reverse().find(script => (script.src || "").match(/(^|\/)xo(?:\.min)?\.js(\?|$)/))) || null;
	mode = script && script.src && new window.URL(script.src, location.href).searchParams.get("mode") || null;
	mode = mode || xover._mode || "legacy";
	return ["legacy", "modern"].includes(mode) ? mode : "legacy";
}

if (!xover.hasOwnProperty("mode")) {
	Object.defineProperty(xover, "mode", {
		configurable: true,
		enumerable: false,
		get: function () {
			return xover._mode = xover.resolveMode(xover._mode);
		},
		set: function (mode) {
			xover._mode = xover.resolveMode(mode);
			xover.syncModeMeta(xover._mode);
			if (typeof (xover.applyModeHandlers) == "function") {
				xover.applyModeHandlers();
			}
			return xover._mode;
		}
	});
	xover.mode = xover.resolveMode();
}

xover.URL = function (href, base, options = {}) {
	if (href === null) {
		throw new TypeError(`${href} is not a valid value for xover.URL`);
	}
	//if (!(this instanceof xover.URL)) return new xover.URL(href, base, options);
	options = typeof (options) == 'function' ? { fn: options } : { ...options }
	if (!new.target && instanceOf.call(this, xover.Request, xover.URL)) {
		let { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } = this.settings;
		if (instanceOf.call(body, XMLDocument) && !headers.has("content-type")) {
			headers.set("content-type", "application/xml; charset=UTF-8")
		}
		options = { method: body ? 'POST' : method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal, ...options }
	}
	function cloneHeaders(headers) {
		const clonedHeaders = new Headers();
		const originalHeaders = new Headers(headers);
		originalHeaders.forEach((value, key) => clonedHeaders.set(key, value));
		return clonedHeaders;
	}
	let { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } = options;
	let settings = { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal };
	settings.headers = cloneHeaders(settings.headers);
	let url = href || '';
	url = url.value || `${url}`; //url.value is intended for inputs like attr nodes that has encoded entities (like &)
	url = xover.json.evaluate(url);
	[, method, url] = `${url}`.match(/^(GET|HEAD|POST|PUT|DELETE|CONNECT|OPTIONS|TRACE|PATCH)?(.*)/);
	settings["method"] = settings["method"] || method;
	if (settings["payload"] instanceof Node) {
		settings["body"] = settings["payload"];
		delete settings["payload"];
	}
	if (!method && settings["body"]) {
		settings["method"] = 'POST'
	}
	try {
		if (base && base.protocol && base.origin == "null") {
			url = url.replace(/^#/, `${base.protocol}#`)
			base = '';
		}
		url = new URL(url.trim().replace(/^[\/\\]/, location.basepath || '/')/*.replace(/\+/g, '%2B').replace(/\s/g, '%20')*/, base || location.origin + location.pathname.replace(/[^/]+$/, ""));
		Object.setPrototypeOf(url, xover.URL.prototype);
	} catch (e) {
		return null
	}
	let query = new URLSearchParams(settings["query"] || settings["payload"] || {});
	[...query.entries()].forEach(([key, value]) => url.searchParams.append(key, value));
	delete settings["query"];
	delete settings["payload"];
	/*settings = typeof (get_evaluated_settings) === 'function' && xover.json.combine(xover.manifest.getSettings(url, 'headers'), settings) || settings;*/
	let evaluated_settings = typeof (options.fn) === 'function' ? options.fn.call(href, url) : {};
	xover.json.combine.call(url.settings, evaluated_settings, settings);
	[...url.searchParams.entries()].filter(([key]) => key[0] === "^").forEach(([key, value]) => {
		url.settings.headers.set(key.slice(1), value);
		url.searchParams.delete(key)
	});
	let parameters = [];
	let parameters_handler = {
		get: function (self, key) {
			if (key in self) {
				const value = self[key];
				return typeof value === "function" ? value.bind(url.searchParams) : value;
			}
			return url.searchParams.get(key)
		},
		set: function (self, key, value) {
			if (value === undefined) {
				return key[0] === '^'
					? url.headers.delete(key.substring(1))
					: url.searchParams.delete(key)
			}
			if (value && value.constructor == {}.constructor) {
				value = JSON.stringify(value)
			}
			if (key[0] === '^') {
				return url.headers.set(key.substring(1), value)
			} else {
				return url.searchParams.set(key, value)
			}
		}, deleteProperty: function (self, key) {
			return url.searchParams.delete(key)
		}
	}
	Object.defineProperty(url, 'parameters', {
		get: function () {
			if (['function:'].includes(this.protocol)) {
				return parameters;
			} else {
				return new Proxy(this.searchParams, parameters_handler);
			}
		}, set: function (input) {
			if (!input) {
				parameters.length = 0;
			} else if (input.constructor === [].constructor) {
				parameters = input
			} else if (["function:"].includes(this.protocol)) {
				parameters = [input]
			} else if (input.constructor === {}.constructor) {
				for ([key, value] of Object.entries(input)) {
					parameters_handler.set(parameters, key, value);
				}
			} else {
				parameters.push(input)
			}
		}
	})
	url.appliedHref = url.href;
	return url;
}

xover.URL.prototype = Object.create(URL.prototype);
URL.searchParams = URL.searchParams || Object.getOwnPropertyDescriptor(URL.prototype, 'searchParams');
Object.defineProperty(xover.URL.prototype, 'searchParams', {
	get: function () {
		const params = URL.searchParams.get.call(this);
		if (!Object.hasOwn(this, 'appliedHref')) this.appliedHref = this.href;
		return params instanceof SearchParams && params.url === this ? params : new SearchParams(params, this);
	},
	configurable: true
});
for (let prop of ['method', 'headers', 'body', 'mode', 'credentials', 'cache', 'redirect', 'referrer', 'integrity', 'keepalive', 'signal']) {
	Object.defineProperty(xover.URL.prototype, prop, {
		get: function () {
			return this.settings[prop];
		},
		set: function (input) {
			return this.settings[prop] = input;
		}
	})
}

Object.defineProperty(xover.URL.prototype, 'tryParse', {
	value: function (href, base, options) {
		try {
			return xover.URL(href, base, options);
		} catch {
			return null;
		}
	}
})

Object.defineProperty(xover.URL.prototype, 'requests', {
	get: function () {
		if (!Object.hasOwnProperty(this, 'requests')) {
			Object.defineProperty(this, 'requests', {
				value: new Map(),
				writable: false,
				enumerable: false,
				configurable: true
			});
		}
		return this.requests;
	}
});

Object.defineProperty(xover.URL.prototype, 'request', {
	get: function () {
		const self = this;
		const url = this;
		return function (...args) {
			const target = this === url || !this ? null : this;
			if (!target) return new xover.Request(url, ...args);
			if (!url.requests.has(target)) {
				url.requests.set(target, xover.Request.call(target, url, ...args));
			}
			let request = url.requests.get(target);
			xover.requests.set(target, request);
			request.source = self.source;
			return request;
		};
	},
	set: function (request) {
		xover.requests.set(this, request);
		this.requests.set(this, request);
	}
});

//Object.defineProperty(xover.URL.prototype, 'tags', {
//    get: function () {
//        let tags = new Set();
//        if (!Object.hasOwnProperty(this, "tags")) {
//            Object.defineProperty(this, 'tags', {
//                get: function () {
//                    let hash = this.hash;
//                    hash && tags.add('#' + hash.replace(/^#/, '').split(/#|\?/)[0]);
//                    return tags;
//                }
//            })
//        }
//        return tags;
//    }
//})

Object.defineProperty(xover.URL.prototype, 'fetch', {
	get: function () {
		const self = this;
		return async function (...args) {
			let target = this || self;
			let request = self.request.call(target);
			return request ? request.fetch.call(target, ...args) : xover.fetch(target, args);
		}
	}
});

Object.defineProperty(xover.URL.prototype, 'getOptions', {
	value: async function (settings = {}) {
		if (Object.prototype.hasOwnProperty.call(this, 'contract')) return await this.contract;
		if (this.source) {
			let contract = this.source.contract;
			if (contract) return await contract;
		}
		let url = this;
		let pending = (async function () {
			// Contract discovery is a real request too. Resolve manifest expressions
			// before sending it so protected endpoints receive the same credentials as
			// the request that follows.
			let headers = new Headers(xover.json.evaluate([...url.settings.headers]));
			if (!headers.has('Accept')) headers.set('Accept', 'application/x-xover-contract+headers');
			let method = settings.method || (headers.get('Accept').includes('application/x-xover-contract+headers') ? 'HEAD' : 'GET');
			let response = await fetch(url, {
				method,
				headers,
				credentials: url.settings.credentials
			});
			if (!response.ok) return null;
			let contentType = response.headers.get('Content-Type') || '';
			let declared = response.headers.has('X-Contract-Exists') || contentType.includes('application/x-xover-contract+json');
			if (!declared) return null;
			let payload = contentType.includes('json') ? await response.json().catch(() => ({})) : {};
			let parseParameters = value => (value || '').split(',').filter(Boolean).map(parameter => {
				let [name, ...properties] = parameter.split(';');
				return properties.reduce((parameter, property) => {
					let [key, value] = property.split('=', 2);
					if (key) parameter[key] = value === 'true' ? true : value === 'false' ? false : value;
					return parameter;
				}, { name });
			});
			let exists = response.headers.get('X-Contract-Exists');
			let parameters = response.headers.get('X-Contract-Parameters');
			let outputParameters = response.headers.get('X-Contract-Output-Parameters');
			let requiredParameters = new Set(parseParameters(response.headers.get('X-Contract-Required-Parameters')).map(parameter => parameter.name));
			let contract = {
				...payload,
				exists: exists == null ? payload.exists !== false && response.ok : exists === 'true',
				type: response.headers.get('X-Contract-Type') || payload.type,
				routine: response.headers.get('X-Contract-Routine') || payload.routine,
				version: response.headers.get('X-Contract-Version') || payload.version,
				id: response.headers.get('X-Contract-Id') || payload.contract,
				parameters: [
					...(parameters == null ? payload.parameters || [] : parseParameters(parameters)).map(parameter => ({ ...parameter, required: requiredParameters.has(parameter.name) || parameter.required === true })),
					...parseParameters(outputParameters).map(parameter => ({ ...parameter, output: true }))
				]
			};
			return contract;
		})();
		Object.defineProperty(this, 'contract', { value: pending, writable: true, configurable: true });
		try {
			this.contract = await pending;
			return this.contract;
		} catch (e) {
			this.contract = null;
			return null;
		}
	},
	writable: true,
	configurable: true
});

Object.defineProperty(xover.URL.prototype, 'settings', {
	get: function () {
		const settings = new Proxy({ headers: new Headers() }, {
			get: (target, prop) => {
				if (Object.prototype.hasOwnProperty.call(target, prop)) {
					return target[prop];
				} else {
					return (this.request || {})[prop]
				}
			},
			set: (target, prop, value) => {
				Object.defineProperty(target, prop, {
					value
					, writable: true
					, configurable: true
				})
				return true;
			}
		})
		if (!Object.hasOwnProperty(this, "settings")) {
			Object.defineProperty(this, 'settings', {
				value: settings
			})
		}
		return this.settings;
	}
});

URL.href = URL.href || Object.getOwnPropertyDescriptor(URL.prototype, 'href');
Object.defineProperty(xover.URL.prototype, 'href', {
	get: function () {
		const absHref = URL.href.get.call(this);
		if (this.origin !== location.origin) return absHref;
		const pathname = URL.pathname.get.call(this);
		const originSeg = this.origin === 'null' ? this.protocol : this.origin;
		const hostSeg = this.origin === 'http://localhost' ? '/' + pathname.split('/')[1] : '';
		const baseSeg = this.origin === 'null' ? '' : location.pathname.replace(/[^\/]+$/, "");
		const prefix = originSeg + hostSeg + baseSeg;
		if (absHref.startsWith(prefix)) {
			return absHref.replace(new RegExp('^' + prefix), '');
		}
		return this.relativeTo(location.href);
	}
});

Object.defineProperty(xover.URL.prototype, 'relativeTo', {
	value: function (other) {
		const from = other instanceof xover.URL ? other : new xover.URL(other);
		const target = this;
		try {
			if (from.origin !== target.origin) return target.toString();
		} catch (e) {
			console.log(from)
			console.log(target)
			console.debug('XOver: could not compare URL origins', e);
		}
		let from_pathname = URL.pathname.get.call(from);
		let to_pathname = URL.pathname.get.call(target);
		const fromSeg = URL.pathname.get.call(from).split('/').filter(Boolean);
		const toSeg = to_pathname.split('/').filter(Boolean);
		const isDir = to_pathname.endsWith('/');
		const baseDirs = from_pathname.endsWith('/') ? fromSeg : fromSeg.slice(0, -1);
		let i = 0;
		while (i < baseDirs.length && i < toSeg.length && baseDirs[i] === toSeg[i]) i++;
		const up = baseDirs.length - i;
		const segments = [...Array(up).fill('..'), ...toSeg.slice(i)];
		let rel = segments.join('/') || '.';
		if (isDir) rel += '/';
		return rel + target.search + target.hash;
	},
	writable: true
});

Object.defineProperty(xover.URL.prototype, 'clone', {
	value: function (settings = {}) {
		let clone = new xover.URL(this.href);
		if (originBoundContinuations.has(this)) originBoundContinuations.add(clone);
		let inherited_settings = {};
		for (let prop of ['method', 'headers', 'body', 'mode', 'credentials', 'cache', 'redirect', 'referrer', 'integrity', 'keepalive', 'signal']) {
			let value = this.settings?.[prop];
			if (value !== undefined) inherited_settings[prop] = prop === 'headers' ? new Headers(value) : value;
		}
		xover.json.combine.call(clone.settings, inherited_settings, settings);
		// Function-backed sources keep their callback on the URL.  A clone is used
		// to create an immutable request snapshot, so it must retain that binding.
		if (typeof this.fn === 'function') {
			Object.defineProperty(clone, 'fn', {
				value: this.fn,
				writable: true,
				configurable: true
			});
		}
		return clone;
	}
});

Object.defineProperties(xover.URL.prototype, {
	dirty: {
		get: function () {
			return this.appliedHref !== undefined && this.href !== this.appliedHref;
		},
		configurable: true
	},
	notifyChange: {
		value: function (detail = {}) {
			let source = this.source;
			let request = detail.request || source?.document?.request;
			// Forward an independent URL event, not the enclosing searchParams event.
			window.dispatchEvent(new xover.listener.Event('urlchange', {
				...detail,
				source,
				url: this,
				request,
				dirty: this.dirty
			}, this, null));
			return this;
		},
		writable: true,
		configurable: true
	},
});

Object.defineProperty(URL.prototype, 'filename', {
	get: function () {
		let parts = this.resource.replace(/\/$/, '').split(/\//g)
		return parts.pop() || ""
	}
})

Object.defineProperty(URL.prototype, 'extension', {
	get: function () {
		let file_parts = this.pathname.split(/\.|\//g);
		return file_parts.pop();
	}
});

URL.pathname = URL.pathname || Object.getOwnPropertyDescriptor(URL.prototype, 'pathname');
Object.defineProperty(xover.URL.prototype, 'pathname', {
	get: function () {
		let pathname = URL.pathname.get.call(this);
		try {
			if (this.origin !== location.origin && this.origin !== 'null') {
				pathname = this.origin + pathname;
			}
			return pathname.replace(/[#?].*/, '').replace(new RegExp(`^${(this.origin === 'http://localhost' ? '/' + pathname.split(/\//)[1] : '/')}${location.pathname.replace(/[^\/]+$/, "")}`), "");
		} catch (e) {
			console.log(pathname)
			console.debug('XOver: could not resolve the local path', e);
		}
	}
});

Object.defineProperty(URL.prototype, 'folders', {
	get: function () {
		let parts = this.resource.split(/\//g)
		parts.pop() // filename
		return parts.filter(Boolean)
	}
})

Object.defineProperty(URL.prototype, 'dirname', {
	get: function () {
		let parts = this.folders
		return '/' + parts.join('/') + '/'
	}
})

Object.defineProperty(URL.prototype, 'foldername', {
	get: function () {
		let parts = this.folders
		return parts[parts.length - 1] || ""
	}
})

Object.defineProperty(URL.prototype, 'parent', {
	get: function () {
		let pathname = this.pathname
		if (!pathname.endsWith('/')) pathname = pathname.replace(/[^/]+$/, '')
		return new URL(pathname, this.origin)
	}
})

Object.defineProperty(URL.prototype, 'resource', {
	get: function () {
		const pathname = this.pathname;
		return pathname.replace(/[#?].*/, '');
	}
});

// Keep the native URL.prototype.hash accessor. At script scope `this` is window,
// which cannot be used as the receiver of a native URL getter.

Object.defineProperty(xover.URL.prototype, 'tag', {
	get: function () {
		if (this.protocol === 'function:') {
			return this.protocol + this.hash.replace(/^#/, '');
		} else {
			return xover.URL('#' + this.hash.replace(/^#/, '').split(/#|\?/)[0]).hash.replace(/^#/, '');
		}
	}
});

Object.defineProperty(xover.URL.prototype, 'toString', {
	value: function () {
		if (this.origin === "null" || this.origin === window.location.origin) {
			//const basePath = location.basepath || '';
			//const normalizedBasePath = basePath ? `/${basePath.replace(/^\/|\/$/g, '')}/` : '';
			//const pathname = this.pathname.startsWith(normalizedBasePath)
			//    ? this.pathname
			//    : normalizedBasePath + this.pathname.replace(/^\/+/, '');
			const origin = this.origin === "null" ? this.protocol : this.origin;
			const pathname = URL.pathname.get.call(this);
			return `${origin}${pathname}${this.search}${this.hash}`;
		}
		return URL.href.get.call(this);
	},
	configurable: true,
	writable: true
});

Object.defineProperty(URL.prototype, 'basepath', {
	get: function () {
		return ""
	}
})

Object.defineProperty(xover.URL.prototype, 'basepath', {
	get: function () {
		const pathname = URL.pathname.get.call(this);
		const basepath = `${(this.origin === 'http://localhost' ? '/' + pathname.split(/\//)[1] : '') + '/'}`;
		return basepath + (this._basepath || '');
	}, set: function (value) {
		Object.defineProperty(this, '_basepath', {
			enumerable: false, configurable: false, writable: true,
			value
		})
	}
});
Object.defineProperty(URL.prototype, 'path', {
	get: function () {
		const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		let pathname = this.pathname.replace(/[^/]+$/, "")
		if (this.origin == window.location.origin) {
			let base = (location.basepath || "").replace(/^\/|\/$/g, "")
			if (base) {
				let rx = new RegExp(`^/?${escapeRegExp(base)}/?`)
				pathname = pathname.replace(rx, "")
			}
		}

		let ownbase = (this.basepath || "").replace(/^\/|\/$/g, "")
		if (ownbase) {
			let rx = new RegExp(`^/?${escapeRegExp(ownbase)}/?`)
			pathname = pathname.replace(rx, "")
		}
		return pathname.replace(/^\/|\/$/g, "")
	}
})

Object.defineProperty(URL.prototype, 'params', {
	get: function () {
		return this.searchParams
	}
});

Object.defineProperty(URL.prototype, 'fetch', {
	value: async function (...args) {
		return xover.fetch(this, args);
	}
});

Object.defineProperty(Location.prototype, 'basepath', {
	get: function () {
		return this._basepath || '';
	}, set: function (value) {
		Object.defineProperty(this, '_basepath', {
			enumerable: false, configurable: false, writable: true,
			value
		})
	}
});

Object.defineProperty(Location.prototype, 'url', {
	get: function () {
		return new xover.URL(this.href)
	}
})

xover.sources.defaults["#login"] = xover.xml.createDocument(`<?xml-stylesheet type="text/xsl" href="login.xslt" role="login" target="body"?><xo:login xmlns:xo="http://panax.io/xover"/> `);

xover.sources.defaults["#shell"] = xover.xml.createDocument('<?xml-stylesheet type="text/xsl" href="shell.xslt" role="shell" target="body"?><shell:shell xmlns:xo="http://panax.io/xover" xmlns:shell="http://panax.io/shell" xmlns:state="http://panax.io/state" xmlns:source="http://panax.io/source" xo:id="shell" xo:hash=""></shell:shell>');

xover.sources.defaults["#settings"] = xover.xml.createDocument('<?xml-stylesheet type="text/xsl" href="settings.xslt" role="settings" target="@#shell @#settings"?><shell:settings xmlns:shell="http://panax.io/shell"/>');

xover.ProcessingInstruction = function (stylesheet) {
	if (!(this instanceof xover.ProcessingInstruction)) return new xover.ProcessingInstruction(stylesheet);
	let attribs = xover.json.fromAttributes(stylesheet.data);
	attribs["dependencies"] = [];
	if (attribs.target) {
		attribs["target"] = attribs["target"] || undefined;
		attribs["dependencies"] = [...attribs["target"].matchAll(/@(#[-\w]+)/g)].map(match => match[1]);
	} else {
		attribs["target"] = undefined;
	}
	for (let prop in attribs) {
		if (stylesheet.hasOwnProperty(prop)) continue;
		Object.defineProperty(stylesheet, prop, {
			get: function () {
				return attribs[prop];
			},
			set: function (input) {
				attribs[prop] = input
				let current_attributes = xover.json.fromAttributes(stylesheet.data);
				let new_attributes = Object.assign({}, attribs);
				delete new_attributes["target"];
				delete new_attributes["dependencies"];
				stylesheet.data = xover.json.toAttributes(Object.assign(current_attributes, new_attributes));
			}
		});
	}
	//if (!stylesheet.hasOwnProperty("document")) {
	//    Object.defineProperty(stylesheet, 'document', {
	//        get: function () {
	//            //this.ownerDocument.store = this.ownerDocument.store || (xover.stores.find(this.ownerDocument).shift() || document.createElement('p')).store //Se pone esta solución pero debería tomar automáticamente el store. Ver si se puede solucionar este problema de raíz.
	//            try {
	//                if (!this.href) return undefined;
	//                let store = this.ownerDocument.store;
	//                href = this.href;
	//                let document = store && store.sources[href] || xover.sources[href];
	//                document.store = store;
	//                document.href = href;
	//                return document
	//            } catch (e) {
	//                console.log(`Couldn't retrieve document for stylesheet ${this.href}: ${e.message}`)
	//            }
	//        }
	//    });
	//}
	//if (!stylesheet.href) {
	//    console.warn('Href attribute is missing from stylesheet!');
	//}
	Object.setPrototypeOf(stylesheet, xover.ProcessingInstruction.prototype)
	return stylesheet;
}

xover.ProcessingInstruction.prototype = Object.create(ProcessingInstruction.prototype);

xover.storage = {};
xover.spaces = {};
xover.xml.namespaces = xover.spaces;

xover.spaces["$"] = {};
xover.spaces["debug"] = "http://panax.io/debug"
xover.spaces["html"] = "http://www.w3.org/1999/xhtml"
xover.spaces["js"] = "http://panax.io/languages/javascript"
xover.spaces["data"] = "http://panax.io/data"
xover.spaces["metadata"] = "http://panax.io/metadata"
xover.spaces["mml"] = "http://www.w3.org/1998/Math/MathML"
xover.spaces["session"] = "http://panax.io/session"
xover.spaces["site"] = "http://panax.io/site"
xover.spaces["store"] = "http://panax.io/store"
xover.spaces["store-state"] = "http://panax.io/store/state"
xover.spaces["searchParams"] = "http://panax.io/site/searchParams"
xover.spaces["meta"] = "http://panax.io/site/meta"
xover.spaces["state"] = "http://panax.io/state"
// Textarea resize metadata belongs to the framework, including when its scope
// is an XML attribute. Applications need not declare these prefixes themselves.
xover.spaces["height"] = "http://panax.io/state/height"
xover.spaces["width"] = "http://panax.io/state/width"
xover.spaces["svg"] = "http://www.w3.org/2000/svg"
xover.spaces["temp"] = "http://panax.io/temp"
xover.spaces["transformiix"] = "http://www.mozilla.org/TransforMiix"
xover.spaces["xhtml"] = "http://www.w3.org/1999/xhtml"
xover.spaces["xlink"] = "http://www.w3.org/1999/xlink"
xover.spaces["xmlns"] = "http://www.w3.org/2000/xmlns/"
xover.spaces["xo"] = "http://panax.io/xover"
xover.spaces["xover"] = "http://panax.io/xover"
xover.spaces["xml"] = "http://www.w3.org/XML/1998/namespace"
xover.spaces["xsi"] = "http://www.w3.org/2001/XMLSchema-instance"
xover.spaces["xson"] = "http://panax.io/xson"
xover.spaces["xsl"] = "http://www.w3.org/1999/XSL/Transform"
xover.spaces["env"] = "http://panax.io/state/environment"
xover.spaces["globalization"] = "http://xover.dev/globalization"
xover.spaces["v"] = "urn:schemas-microsoft-com:vml"
xover.spaces["x"] = "urn:schemas-microsoft-com:office:excel"
xover.spaces["o"] = "urn:schemas-microsoft-com:office:office"

xover.timeouts = new Map();

xover.alertManager = new Map();
xover.dom.alert = async function (message) {
	xover.alertManager[message] = xover.alertManager[message] || xover.delay(1).then(async () => {
		let xMessage = xover.data.createMessage(message)
		await xMessage.addStylesheet({ href: "message.xslt", role: "modal" });
		try {
			dom = await xMessage.transform();
			if (!(dom && dom.documentElement)) alert(message);
			dom.documentElement.selectNodes('//text()').filter(text => text.data.trim()).forEach(text => text.replaceWith(xover.string.toHTML(text)))
			dom.selectNodes(`//@xo-scope[starts-with(.,'context:')]`).remove();
			if (![...document.querySelectorAll(`${dom.firstElementChild.localName}`)].map(el => el.selectNodes(".//text()").filter(text => text.data.trim()).join("\n")).includes(dom.selectNodes(".//text()").filter(text => text.data.trim()).join("\n"))) {
				document.body && document.body.appendChild(dom.documentElement)
			}
			return dom.documentElement;
		} catch (e) {
			console.error(e)
			return xover.dom.createDialog(typeof (message.cloneNode) != 'undefined' && message.cloneNode(true) || message)
		}
	}).finally(() => {
		delete xover.alertManager[message];
	})
	return xover.alertManager[message];
}

xover.dom.createDialog = function (message) {
	if (!message) { return null }
	window.dispatchEvent(new xover.listener.Event('beforeDialog', { message }, message));
	let original_message = message;
	let dialog_id = `dialog_${xover.cryptography.generateUUID()}`
	let dialog = document.querySelector(`#${dialog_id}`) || xover.messages.get(`${original_message}`) || null;
	if (dialog) {
		if (window.document.contains(dialog)) {
			!dialog.open && dialog.show()
			return dialog;
		}
		dialog.remove()
		dialog = null;
	}
	if (!dialog) {
		let frag = window.document.createDocumentFragment();
		let p = window.document.createElement('p');
		p.innerHTML = `<dialog id="${dialog_id}" class="xover-component"><form method="dialog" onsubmit="closest('dialog').remove()" style="width:100%; height:100%; padding:1rem;"><menu style="margin-top:.5rem;"><button type="submit">Close</button></menu></form></dialog>`;
		frag.append(...p.childNodes);
		window.document.body.appendChild(frag);
		dialog = document.querySelector(`#${dialog_id}`);
	}
	xover.messages.set((`${original_message}`), dialog);
	[...dialog.querySelectorAll("form > :not(menu)")].removeAll();
	if (message instanceof URL) {
		const iframe = document.createElement('iframe');
		iframe.src = message;
		iframe.onload = function () {
			iframe.style.height = (iframe.contentDocument.firstElementChild.scrollHeight + 0) + 'px';
			iframe.style.width = (iframe.contentDocument.firstElementChild.scrollWidth + 100) + 'px';
			iframe.style.minWidth = '90vw'
			iframe.style.minHeight = '90vh'
			dialog.focus();
			window.dispatchEvent(new xover.listener.Event('dialog', { message }, iframe));
		}
		message = iframe;
	} else if (message.nodeType === Node.DOCUMENT_NODE && !message.firstChild) {
		return message.ready.then(document => xover.dom.createDialog(document.firstElementChild))
	} else if (message.documentElement instanceof HTMLHtmlElement) {
		const blob = new Blob([message], { type: 'text/html' });
		const blobUrl = URL.createObjectURL(blob);
		const iframe = document.createElement('iframe');
		iframe.src = blobUrl;
		iframe.onload = function () {
			iframe.style.height = (iframe.contentDocument.firstElementChild.scrollHeight + 0) + 'px';
			iframe.style.width = (iframe.contentDocument.firstElementChild.scrollWidth + 100) + 'px';
			dialog.focus();
			window.dispatchEvent(new xover.listener.Event('dialog', { message }, iframe));
		}
		message = iframe;
	} else if (message.documentElement instanceof HTMLElement) {
		let frag = window.document.createDocumentFragment();
		let p = window.document.createElement('p');
		p.innerHTML = message.documentElement.outerHTML;
		frag.append(...p.childNodes);
		message = frag;
	} else if ({}.constructor == message.constructor) {
		message = JSON.stringify(message);
	} else if (message instanceof Response) {
		message = message.statusText;
	}

	dialog.querySelector("form").prepend(message);
	document.querySelector(`#${dialog_id}`);
	typeof (dialog.showModal) == 'function' && dialog.showModal();
	return dialog;
}

Object.defineProperty(xover.session, 'updateSession', {
	value: async function (attribute, sync) {
		let session_variables;
		if (!attribute) {
			return;
		} else if (attribute.constructor == {}.constructor) {
			session_variables = new URLSearchParams(attribute);
		} /*else {
            session_variables = new URLSearchParams(`${attribute}=${value}`);
        }*/
		for (let pair of session_variables.entries()) {
			xover.session[pair[0]] = pair[1];
		}
		/*Se deshabilita la actualización por default*/
		if (sync && navigator.onLine && (xover.manifest.server || {})["session"] && await xover.session.status == 'authorized') {
			xover.post.to((xover.manifest.server || {})["session"], session_variables).catch(() => {
				console.log("Error al enviar sesión")
			})
		}
		return Promise.all([...session_variables.keys()].map((key) => xover.session[key]));
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.session, 'connection_id', {
	get: function () {
		return xover.session.getKey("store_id")
	}
	, set: function (input) {
		xover.session.store_id = input;
	}
});

//var __store_id_getter = function () { return xover.session.getKey("store_id") }  /*muestra de getter dinámico*/
Object.defineProperty(xover.session, 'store_id', {
	get: function () {
		return (xover.manifest.server && isFunction(xover.manifest.server.store_id) && xover.manifest.server.store_id() || xover.session.getKey("store_id") || xover.manifest.server.store_id)
	}
	, set: async function (input) {
		xover.dom.updateTitle();
	}
});

Object.defineProperty(xover.session, 'cache_name', {
	get: function () {
		return xover.session.getKey("cache_name") || "";
	}
	, set(input) {
		xover.session.version = input.replace(new RegExp(`${location.hostname}[_-]`), '').replace(/_/, ".");
		xover.dom.updateTitle();
	}
});

xover.browser.isIE = function () {
	let ua = window.navigator.userAgent;
	return /MSIE|Trident/.test(ua) && !xover.browser.isEdge();
}

xover.browser.isEdge = function () {
	let ua = window.navigator.userAgent;
	return /Edge/.test(ua);
}

xover.browser.isSafari = function () {
	let ua = window.navigator.userAgent;
	return /Safari/.test(ua);
}

xover.browser.isIphone = function () {
	return navigator.userAgent.match(/iPhone/i);
}

xover.browser.isIPad = function () {
	return navigator.userAgent.match(/iPad/i);
}

xover.browser.isIOS = function () {
	return xover.browser.isIphone() || xover.browser.isIPad() || navigator.userAgent.match(/Macintosh/i);
}

Object.defineProperty(xover.debug, 'enabled', {
	get: function (ref) {
		return xover.session.debug;
	}
	, set: function (input) {
		xover.session.debug = !!input;
	}
});

var relative_path = (relative_path || "");

function getdate() { return autoCompleteDate("") }

function autoCompleteDate(sDate) {
	let pattern = /\b(\d{1,2})(?:(\/)(\d{1,2})(?:\2(\d{2,4}))?)?/
	let currentDate = new Date();
	let parts = (sDate.match(pattern) || []);
	let day = (parts[1] || currentDate.getDate())
	let month = (parts[3] || currentDate.getMonth() + 1)
	let year = (parts[4] || currentDate.getFullYear())
	let new_date = new Date(month + "/" + day + "/" + year)
	let new_string_date = new_date.toLocaleDateString("en-GB");
	let full_pattern = /\b(\d{1,2})(?:(\/)(\d{1,2})(?:\2(\d{2,4})))/
	if (new_string_date.match(full_pattern)) {
		sDate = new_string_date
	} else {
		new_string_date = day + "/" + month + "/" + year;
		if (new_string_date.match(full_pattern)) {
			sDate = new_string_date
		} else {
			sDate = '';
		}
	}
	return sDate;
}

function setDefaultDate(control) {
	if (!control) return;
	new_string_date = autoCompleteDate(control.value);
	let full_pattern = /\b(\d{1,2})(?:(\/)(\d{1,2})(?:\2(\d{2,4})))/
	if (new_string_date.match(full_pattern)) {
		control.value = new_string_date
	} else {
		control.value = '';
	}
	xover.data.update({
		target: control.id
		, attributes: [{ '@value': new_string_date }, { '@text': new_string_date }]
	});
	return new_string_date;
}

function isValidDate(date_string) {
	//let full_pattern = /\b(\d{1,2})(?:(\/)(\d{1,2})(?:\2(\d{2,4})))/
	//return (sDate.match(full_pattern) && Date.parse(sDate) != 'NaN');
	let date = new Date(date_string);
	return !isNaN(date.getTime());
}

function isValidISODate(sDate) {
	let full_pattern = /\b(\d{4})(?:(-)(\d{1,2})(?:\2(\d{1,2})))/
	return (sDate.match(full_pattern) && Date.parse(sDate) != 'NaN' && (new Date().getFullYear()) - (new Date(Date.parse(sDate)).getFullYear()) < 1000);
}

xover.dom.getGeneratedPageURL = function (config) {
	let html = config["html"];
	let css = config["css"];
	let js = config["js"];
	const getBlobURL = (code, type) => {
		const blob = new Blob([code], { type })
		return URL.createObjectURL(blob)
	}

	const cssURL = getBlobURL(css, 'text/css')
	const jsURL = getBlobURL(js, 'text/javascript')

	const source = `
    <html>
      <head>
        ${(css || "") && `<link rel="stylesheet" type="text/css" href="${cssURL}" />`}
        ${(js || "") && `<script defer="defer" src="${jsURL}"></script>`}
      </head>
      <body>
        ${html || ''}
      </body>
    </html>
  `
	return getBlobURL(source, 'text/html')
}

Object.defineProperty(xover.server, 'uploadFile', {
	value: async function (source, saveAs) {
		if (!(xover.manifest.server["uploadFile"])) {
			throw (new Error("Endpoint for uploadFile is not defined in the manifest"));
		}
		function uploadFile(file, source) {
			return new Promise((resolve, reject) => {
				let reader = new FileReader();
				reader.onload = function (e) {
					let formData = new FormData();
					formData.append(file.name, file);
					let file_id = file.id || xover.cryptography.generateUUID();
					let saveAs = file.saveAs || file.name || file_id;
					let parentFolder = (file.parentFolder || '').replace(/\//g, '\\');
					let request = new xover.Request(xover.manifest.server["uploadFile"] + `?UploadID=${file_id}&saveAs=${saveAs}&parentFolder=${parentFolder}`, { method: 'POST', body: formData, headers: new Headers({ "x-save-as": saveAs, "x-parent-folder": parentFolder, "x-upload-id": file_id }) });
					request.fetch((return_value, response, request) => { return { return_value, response, request } }).then(async ({ return_value, response, request }) => {
						let file_name = response.headers.get("File-Name") + `?name=${file.name.normalize()}`;
						if (!file_name) throw (new Error("Cound't get file name"));
						if (source && source instanceof Node) {
							let temp_value = source.value;
							//if (temp_value.match(/^blob:http:/)) {
							if (source instanceof HTMLElement) {
								if (!source.getAttribute("xo-slot")) {
									source.setAttribute("xo-slot", "x:value");
								}
								source = source.scope;
								source.set(file_name)
							} else if (source instanceof Attr || source instanceof Text) {
								source.set(file_name)
							}
							//}
							//[source, ...xover.stores.find(`//@*[starts-with(.,'blob:') and .='${temp_value}']`)].map(node => node instanceof Attr ? node.set(file_name) : node.setAttribute("value", file_name));
						}
						let tracker = document.getElementById('_tracker_' + file.id);
						if (tracker) {
							tracker.style.width = '100%';
							tracker.className = tracker.className.replace(/\bbg-\w+/ig, 'bg-success');
							tracker.className = tracker.className.replace(/\progress-bar-\w+/ig, '');
						}
						resolve(file_name);
						//let res = new xover.Response(response, request);;
						//let document = await res.processBody();
					})
				}
				reader.readAsDataURL(file);
			})
		}
		let files;
		let uploading = [];
		if (source instanceof HTMLElement && source.type === 'file') {
			file = source.files && source.files[0]
			if (!file) return;
			file.id = source.id;
			file.saveAs = saveAs || source.saveAs || file.id;
			uploading.push(uploadFile(file, source));
		} else if (source instanceof File) {
			file = source;
			file.id = file.id || source.id;
			file.saveAs = saveAs || file.saveAs || file.name;
			uploading.push(uploadFile(file, source));
		} else if (source instanceof Attr) {
			let files = source.value.split(/;/);
			for (let [ix, file_ref] of [...files.entries()]) {
				if (file_ref.indexOf("blob:") == -1) continue;
				let [file_name, searchParams] = file_ref.split("?");
				let record = await (await xover.storehouse.files).get(file_name);
				if (!(record && record.file)) {
					return Promise.reject('Invalid file, upload again');
				}
				file = record.file;
				file.id = record.id;
				file.saveAs = saveAs || record.saveAs || file.id;
				/*let searchParameters = new URLSearchParams(Object.fromEntries(Object.entries({ file: record.file, id: record.id }), [...new URLSearchParams(searchParams.join("&")).entries()]));*/
				uploading.push(uploadFile(file, source).then(file_name => files[ix] = file_name).then(() => source.set(files.join(";"))));
			}
		}
		try {
			return Promise.all(uploading);
		} catch (e) {
			return Promise.reject("Couln't finish uploading files, please try again");
		}
	},
	writable: true, enumerable: false, configurable: false
})

function paddingDiff(col) {
	if (getStyleVal(col, 'box-sizing') == 'border-box') {
		return 0;
	}

	let padLeft = getStyleVal(col, 'padding-left');
	let padRight = getStyleVal(col, 'padding-right');
	return (parseInt(padLeft) + parseInt(padRight));
}

function getStyleVal(elm, css) {
	return (window.getComputedStyle(elm, null).getPropertyValue(css))
}

//xover.data.updateScrollPosition = function (document, coordinates) {
//    let target = coordinates.target;
//    if (target) {
//        Object.entries(coordinates).forEach(([key, value]) => {
//            if (key != 'target' && target.source) {
//                target.source.setAttributeNS(null, `state:${key}-position`, value);
//                //let attributeRef = target.selectSingleNode(`//@state:${key}-position`);
//                //if (attributeRef) {
//                //    attributeRef.ownerElement.setAttributeNS(xover.spaces["state"], `state:${key}-position`, value, false);
//                //}
//            }
//        })
//    }
//}

//xover.dom.onscroll = function () {
//    let element = this;
//    xover.delay(500).then(async () => {
//        let selector = this.selector;
//        xover.site.get("scrollableElements", {})[selector] = xover.dom.getScrollPosition(element);
//        history.replaceState(Object.assign({}, history.state), {}, location.pathname + location.search + (location.hash || ''));
//    })
//}

document.addEventListener("DOMContentLoaded", function (event) {
	xover.init.dom()
});

var content_type = {}
content_type["json"] = "application/json";
content_type["xml"] = "text/xml";

//Object.defineProperty(xover.sources, 'reload', {
//    value: function (file_name_or_array, on_complete) {
//        Object.values(xover.stores).map(store => {
//            //(store.documentElement || document.createElement("p")).setAttributeNS(null, "state:refresh", true);
//            if (store.sources) {
//                store.sources = undefined;
//            }
//        });
//        let current_keys = xover.sources.cloneObject();

//        file_name_or_array = (file_name_or_array || Object.keys(current_keys));
//        if (typeof (file_name_or_array) == 'string') {
//            file_name_or_array = [file_name_or_array];
//        }
//        for (let document_index = 0; document_index < file_name_or_array.length; document_index++) {
//            let file_name = file_name_or_array[document_index];
//            if (file_name in xover.sources) {
//                xover.sources[file_name] = undefined;
//            }
//        }
//        //let storage_enabled = xover.storage.enabled;
//        //if (storage_enabled) {
//        //    xover.storage.disable(file_name_or_array);
//        //}
//        xover.sources.load(file_name_or_array).then(response => {
//            if ((xover.manifest.server || {}).session) {
//                xover.session.checkStatus().then(() => xover.dom.refresh());
//            }
//        });
//        //xover.sources.load(file_name_or_array, (on_complete || function () {
//        //    xover.session.checkStatus().then(() => xover.dom.refresh());
//        //}));
//        //if (storage_enabled) {
//        //    xover.storage.enable();
//        //}
//    },
//    writable: true, enumerable: false
//});

Object.defineProperty(xover.sources, 'xover/normalize_namespaces.xslt', {
	get: function () {
		return xover.xml.createDocument(`
        <xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
          <xsl:output method="xml" indent="no" omit-xml-declaration="yes"/>
          <xsl:template match="@* | * | text() | processing-instruction() | comment()" priority="-1">
            <xsl:copy>
              <xsl:copy-of select=".//namespace::*"/>
              <xsl:copy-of select="@*|*|text()"/>
            </xsl:copy>
          </xsl:template>
        </xsl:stylesheet>
        `)
	}
})

//Object.defineProperty(xover.stores, '#', {
//    get: function () {
//        let source = xover.sources["#"].source;
//        return this[source.tag] || new xover.Store(source.document, { tag: "#" });
//    }
//});

Object.defineProperty(xover.stores, 'active', {
	get: function () {
		let store = xover.stores[xover.site.active] || xover.stores["#"];// || xover.Store(`<?xml-stylesheet type="text/xsl" href="message.xslt" role="modal" target="body" action="append"?><xo:message xmlns:xo="http://panax.io/xover" xo:id="xhr_message_${Math.random()}"/>`);
		//store = store || new xover.Store(xover.xml.createDocument());
		return store;
	}
	, set: async function (input) {
		if (input && typeof input.then == 'function') {
			input = await input;
		}
		if (!(input instanceof xover.Store)) {
			input = new xover.Store(input);
		}

		if (input) {
			let hashtag = input.tag;// || xover.data.hashTagName(input);
			//if (hashtag === xover.stores.active.tag) {
			//    let current_position = xover.data.getScrollPosition();
			//    xover.data.updateScrollPosition(input, current_position);
			//}

			xover.stores[hashtag] = input;
			////if (hashtag != (history.state.seed || (window.top || window).location.hash || xover.stores["#"].tag)) {//(history.state.hash || (window.top || window).location.hash)
			//if (xover.stores[xover.site.active] !== input) {
			//    //xover.dom.history.push((window.top || window).location.hash);
			xover.site.active = hashtag;
			//}
			///*await */xover.stores[hashtag].render();
		}
	}
});

Object.defineProperty(xover.stores, 'find', {
	value: function (ref) {
		let return_array = [];

		let target = xover.stores.active.find(ref);
		if (target) {
			//return_array.push([target, xover.stores.active]);
			return_array.push(target);
		}
		//xover.stores.filter((nombre, document) => document.selectSingleNode(`//*[@xo:id="${typeof (ref) == 'string' ? ref : ref.getAttributeNS("http://panax.io/xover", "id")}"]`))
		for (let xDocument in xover.stores) {
			target = xover.stores[xDocument].find(ref);
			if (target) {
				//return_array.push([target, xover.stores[xDocument]]);
				return_array.push(target);
			}
		}
		//Object.entries(sessionStorage).filter(([key]) => key.match(/^#/) && !xover.stores.hasOwnProperty(key)).map(([hashtag, value]) => {
		//    let restored_document = xover.session.getKey(hashtag)
		//    if (restored_document) {
		//        restored_document = new xover.Store(new xover.Source(restored_document.source).document, { tag: hashtag });
		//        if (restored_document.find(ref)) {
		//            return_array.push(xover.stores[hashtag].find(ref));
		//        }
		//    }
		//})
		return_array = [...new Set(return_array)];
		return new NodeSet(return_array);
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.stores, 'getActive', {
	value: function (attribute, value) {
		let active = Object.entries(xover.stores).reduce((json, [tag, store]) => {
			if (store && store.isActive) {
				json[tag] = store;
			};
			return json;
		}, {});

		return active;
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.stores, 'getInactive', {
	value: function (attribute, value) {
		return Object.entries(xover.stores).reduce((json, item) => { if (!(item[1].isActive)) { json[item[0]] = item[1]; }; return json }, {});
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.stores, 'clear', {
	value: function (attribute, value) {
		Object.keys(this).map(key => delete this[key]);
		sessionStorage.clear();
		return this;
	},
	writable: false, enumerable: false, configurable: false
});

xover.format = function (value, mask, locale = navigator.language) {
	if (value == null || mask == null || mask === '') return value;

	if (typeof value !== 'number') value = Number(value);
	if (Number.isNaN(value)) return value;

	// Sección positiva;negativa;cero
	mask = (mask + ';;').split(';')[value > 0 ? 0 : value < 0 ? 1 : 2] || mask;

	const isPercent = mask.includes('%');
	if (isPercent) value *= 100;

	const decimal = (mask.split('.')[1] || '').replace(/[^0#]/g, '');
	const minimumFractionDigits = decimal.replace(/#/g, '').length;
	const maximumFractionDigits = decimal.length;

	const useGrouping = /#,##/.test(mask);

	let formatted = Math.abs(value).toLocaleString(locale, {
		useGrouping,
		minimumFractionDigits,
		maximumFractionDigits
	});

	// Reemplazar la parte numérica por el valor formateado
	formatted = mask.replace(
		/[#0,]+(?:\.[#0]+)?/,
		formatted
	);

	if (isPercent) {
		formatted = formatted.replace(/%%+/g, '%');
	}

	if (value < 0 && !mask.includes('-') && !mask.includes('(')) {
		formatted = '-' + formatted;
	}

	return formatted;
};

// Capture the framework URL while xo.js is executing, before an async load or iframe.
const xoverScript = document.currentScript || [...document.scripts].reverse().find(script => /(^|\/)xo(?:\.min)?\.js(?:\?|$)/.test(script.src));
const xoverScriptURL = xoverScript && xoverScript.src;
const xoverScriptNonce = xoverScript && xoverScript.nonce;
const modernizingWindows = new WeakMap();

function supportsXSLT(targetWindow) {
	try {
		const parser = new targetWindow.DOMParser();
		const processor = new targetWindow.XSLTProcessor();
		const xml = parser.parseFromString('<test/>', 'application/xml');
		processor.importStylesheet(parser.parseFromString('<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"><xsl:param name="value"/><xsl:template match="/"><ok value="{$value}"/></xsl:template></xsl:stylesheet>', 'application/xml'));
		processor.setParameter(null, 'value', 'ready');
		if (processor.transformToDocument(xml)?.documentElement?.getAttribute('value') === 'ready'
			&& processor.transformToFragment(xml, targetWindow.document)?.querySelector('ok')?.getAttribute('value') === 'ready') return true;
	} catch (_) { /* Missing, disabled or broken native XSLT. */ }
	return false;
}

function ensureXSLT(targetWindow) {
	// The bootstrap may already be running, for example in a public XML page.
	if (targetWindow.xoverXsltReady) return targetWindow.xoverXsltReady.then(() => {
		if (!supportsXSLT(targetWindow)) throw new Error('XOver: XSLT polyfill is not functional');
	});
	if (supportsXSLT(targetWindow)) return;
	return new Promise((resolve, reject) => {
		let script;
		let settled = false;
		const timer = setTimeout(() => finish(new Error('XOver: XSLT initialization timed out')), 35000);
		function finish(error) {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			if (script) script.onload = script.onerror = null;
			if (error) reject(error); else resolve();
		}
		try {
			if (!xoverScriptURL) throw new Error('XOver: cannot locate xo.js to load the local XSLT polyfill');
			const document = targetWindow.document;
			script = document.createElementNS('http://www.w3.org/1999/xhtml', 'script');
			script.src = new URL('polyfills/xslt.js', xoverScriptURL).href;
			script.charset = 'utf-8';
			script.setAttribute('data-autoload', 'false');
			if (xoverScriptNonce) script.nonce = xoverScriptNonce;
			script.onerror = () => finish(new Error(`XOver: unable to load XSLT bootstrap: ${script.src}`));
			script.onload = () => {
				if (!targetWindow.xoverXsltReady) return finish(new Error('XOver: XSLT bootstrap did not initialize'));
				Promise.resolve(targetWindow.xoverXsltReady).then(() => {
					if (!supportsXSLT(targetWindow)) throw new Error('XOver: XSLT polyfill is not functional');
				}).then(() => finish(), finish);
			};
			(document.head || document.documentElement).appendChild(script);
		} catch (error) { finish(error); }
	});
}

xover.modernize = function (targetWindow) {
	targetWindow = targetWindow || (toString.call(this) == '[object Window]' ? this : window);
	if (!modernizingWindows.has(targetWindow)) {
		modernizingWindows.set(targetWindow, modernizeWindow(targetWindow));
	}
	return modernizingWindows.get(targetWindow);
};

async function modernizeWindow(targetWindow) {
	try {
		if (targetWindow.modernized === true) return;
		targetWindow.modernized = 'modernizing'
		const xsltReady = ensureXSLT(targetWindow);
		let xsltExtensionsReady;
		with (targetWindow) {
			Attr.value = Attr.value || Object.getOwnPropertyDescriptor(Attr.prototype, 'value');

			Node.namespaceURI = Node.namespaceURI || Object.getOwnPropertyDescriptor(Node.prototype, 'namespaceURI');

			Element.setAttribute = Element.setAttribute || Element.prototype.setAttribute;
			Element.setAttributeNS = Element.setAttributeNS || Element.prototype.setAttributeNS;
			Element.setAttributeNode = Element.setAttributeNode || Element.prototype.setAttributeNode;
			Element.setAttributeNodeNS = Element.setAttributeNodeNS || Element.prototype.setAttributeNodeNS;

			Element.replaceChild = Element.replaceChild || Element.prototype.replaceChild;

			Element.remove = Element.remove || Element.prototype.remove;
			Element.removeChild = Element.removeChild || Node.prototype.removeChild;
			Element.removeAttribute = Element.removeAttribute || Element.prototype.removeAttribute;
			Element.removeAttributeNS = Element.removeAttributeNS || Element.prototype.removeAttributeNS;

			Element.scrollIntoView = Element.scrollIntoView || Element.prototype.scrollIntoView;

			if (typeof (HasContent) == 'undefined') HasContent = async (element) => (element.ownerElement || element).hasChildNodes();

			if (typeof (Await) == 'undefined') Await = async (script) => xover.waitFor(script);

			if (typeof (Click) == 'undefined') Click = function (...args) { return this instanceof HTMLElement && this.contains(xover.listener.click.target) && (args.length ? args : true) || null }

			if (typeof (Delay) == 'undefined') Delay = async function (time = 1000, then_clause) { return xover.delay(time).then(result => then_clause ? xover.eval.call(this, then_clause) : result) }

			if (typeof (Intersect) == 'undefined') Intersect = function () { return this.isIntersecting || null };

			if (typeof (Dependants) == 'undefined') Dependants = function () { return [...this.querySelectorAll('[xo-source],[xo-stylesheet],[xo-store],[xo-scope]')].filter(xover.references.isSection) };

			if (typeof (XML) == 'undefined') XML = xover.xml.fromString;
			if (typeof (xml) == 'undefined') xml = xover.xml.fromString;
			if (typeof (HTML) == 'undefined') HTML = xover.string.toHTML;
			if (typeof (html) == 'undefined') html = xover.string.toHTML;
			if (typeof (CurrentYear) == 'undefined') CurrentYear = () => new Date().getFullYear();
			if (typeof (Entries) == 'undefined') Entries = (node) => [node.name, +node.value];
			if (typeof (Parent) == 'undefined') Parent = function (node) { return node.parentNode }
			if (typeof (NodeName) == 'undefined') NodeName = function (node) { return node.name || node.nodeName }
			if (typeof (Name) == 'undefined') Name = function (node = this) { return node instanceof Element ? (node.getAttributeNode("Name") || node.getAttributeNode("name")) : node.nodeName }
			if (typeof (Sum) == 'undefined') Sum = function (x, y) { return +x + +y }
			if (typeof (Max) == 'undefined') Max = function (x, y) { return (+x > +y) ? +x : +y }
			if (typeof (Count) == 'undefined') Count = function (acc, curr) { return (typeof acc === 'number' && typeof curr !== 'undefined') ? acc + 1 : 2 }
			if (typeof (Find) == 'undefined') Find = function (selector, target = document) { return selector ? target.querySelector(selector) : target.contains(this) && this }
			if (typeof (Avg) == 'undefined') Avg = (result, value, ix, array) => (+result + +value) / (ix == array.length - 1 ? array.length : 1);
			if (typeof (Money) == 'undefined') Money = function (x, format = xover.site.locale) {
				let money = new Intl.NumberFormat(format, {
					style: 'currency',
					currency: 'USD',
				});
				return money.format(x)
			}
			if (typeof (Format) == 'undefined') {
				Format = function (value, format, locale = xover.site?.locale || navigator.language) {
					if (typeof xover?.format === 'function') {
						return xover.format(value, format, locale);
					}

					return value;
				}
			}
			if (typeof (Group) == 'undefined') Group = (result, arg) => {
				result = result instanceof Node && {} || result;
				for (let [key, value] of [(arg instanceof Attr && Entries(arg) || arg instanceof Element && [...arg.attributes].map(attr => [attr.name, attr.value]) || [])]) {
					Object.defineProperty(result, "Count", { value: !result.hasOwnProperty("Count") ? 0 : result.Count, writable: true, enumerable: false, configurable: true });
					result.Count += 1;

					Object.defineProperty(result, "Operator", { value: result.Operator || (x => x), writable: true, enumerable: false, configurable: true });

					if (!result[key]) result[key] = 0;
					result.Value = result[key];
					result[key] = result.Operator.apply(result, [value, result[key]]);
					delete result["Value"]
				}
				return result
			}

			xover.eval = function (condition, params = []) {
				let self = this;
				params = params instanceof Array ? params : [params];
				try {
					if (condition == undefined) {
						return condition
					} else if (typeof (condition) == 'boolean') {
						return condition;
					} else if (typeof (condition) == 'function') {
						return condition.apply(self, params);
					} else if (existsFunction(condition)) {
						let fn = eval(condition);
						try {
							return fn.apply(self, params)
						} catch (e) {
							if (e.message.indexOf('Illegal invocation') != -1) {
								return fn.apply(window.document, params)
							}
						}
					} else {
						let promises = [];
						let json = "[]"
						if (condition.constructor === {}.constructor) {
							json = JSON.stringify(condition)
						} else if (condition[0] != "{") {
							json = `{${condition.replace(/`/g, '"')}}`
						}
						for (let [fn, params] of [...eval(`new Map(Object.entries(${json}))`)]) {
							let result = xover.eval.call(self, fn, params);
							if (!(result == undefined || result instanceof Promise)) {
								if (!([true, false].includes(result) || result instanceof Node)) {
									result = xover.eval.apply(self, result instanceof Array ? result : [result]);
								}
							}
							promises.push(result)
						}
						return Promise.all(promises).then(results => results.every(result => ([true, false].includes(result) || result instanceof Node)) ? !results.some(result => result === false) : null);
					}
				} catch (e) {
					if (e instanceof SyntaxError || e.message.indexOf('not a valid selector') != -1) {
						xover.context = self;
						let result;
						try {
							result = eval(`(${condition.replace(/^#/, '')})`);
							if (result instanceof Promise && params.length) {
								result = new Promise((resolve, reject) => {
									return resolve(result.then(async result => result == true ? await xover.waitFor.apply(self, params) : result))
								})
							}
						} catch (e) {
							if (e instanceof ReferenceError) {
								try {
									return window.document.querySelector(condition) || condition;
								} catch (e) { }
							}
						}
						return result;
					} else if (e instanceof ReferenceError) {
						try {
							return window.document.querySelector(condition) || condition;
						} catch (e) { }
					}
				}
			}

			xover.waitFor = async function (condition, timeout) {
				let self = this;
				// DOM waits are resumed by the shared observer, without polling.
				if (condition && typeof condition.selector === 'string') {
					return new Promise((resolve, reject) => {
						const root = condition.root || window.document;
						const signal = condition.signal;
						let timer;
						let settled = false;
						const finish = (error, target) => {
							if (settled) return;
							settled = true;
							xover.waitFor.suspended.delete(entry);
							clearTimeout(timer);
							signal?.removeEventListener('abort', abort);
							error ? reject(error) : resolve(target);
						};
						const abort = () => finish(signal.reason || new DOMException('Aborted', 'AbortError'));
						const entry = {
							selector: condition.selector, root, context: self,
							resume() {
								try {
									const target = root.querySelector(this.selector);
									if (target) finish(null, target);
								} catch (error) { finish(error); }
							}
						};
						if (signal?.aborted) { abort(); return; }
						xover.waitFor.suspended.add(entry);
						signal?.addEventListener('abort', abort, { once: true });
						if (timeout) timer = setTimeout(() => finish(new TimeoutError('')), timeout);
						entry.resume();
					});
				}
				return new Promise((resolve, reject) => {
					const startTime = Date.now();

					async function check() {
						let result;
						if (!condition) {
							return resolve(condition);
						} else if (condition instanceof Node) {
							result = condition
						} else if (condition instanceof Promise) {
							return resolve(await condition);
						} else {
							result = await xover.eval.call(self, condition)
						}
						if ([true, false].includes(result) || result instanceof Node) {
							return resolve(result)
						}

						if (timeout && Date.now() - startTime >= timeout) {
							return reject(new TimeoutError(''));
						}
						setTimeout(check, 100);
					}

					check();
				});
			}

			xover.waitFor.suspended = new Set();
			xover.waitFor.resumeDOM = function () {
				for (const entry of [...xover.waitFor.suspended]) entry.resume();
			};

			xover.suspense = async function (fn, ...args) {
				let self = this;
				while (true) {
					let result = await xover.eval.call(self, fn, args);
					if (result) return result;
					await xover.delay(100);
				}
			}

			if (typeof (WaitFor) == 'undefined') WaitFor = xover.waitFor;

			function extend(sup, base) {
				let descriptor = Object.getOwnPropertyDescriptor(
					base.prototype, "constructor"
				);
				base.prototype = Object.create(sup.prototype);
				let handler = {
					construct: function (target, args) {
						let obj = Object.create(base.prototype);
						this.apply(target, obj, args);
						return obj;
					},
					apply: function (target, that, args) {
						sup.apply(that, args);
						base.apply(that, args);
					}
				};
				let proxy = new Proxy(base, handler);
				descriptor.value = proxy;
				Object.defineProperty(base.prototype, 'constructor', descriptor);
				return proxy;
			}

			String.prototype.matches = function (key) {
				tag = this;
				return tag == key
					|| key[0] == '^' && (
						tag.match(RegExp(key, "i"))
						//|| tag.match(RegExp(key.replace(/([.*()\\])/ig, '\\$1'), "i"))
					)
					|| key[0] == '~' && (
						key.slice(-1) == '~' ? tag.indexOf(key.slice(1, -1)) != -1
							: tag.endsWith(key.slice(1))
					)
					|| key[0] == '*' && (
						key.slice(-1) == '*' ? tag.indexOf(key.slice(1, -1)) != -1
							: tag.endsWith(key.slice(1))
					)
					|| ['~', '*'].includes(key.slice(-1)) && tag.startsWith(key.slice(0, -1))
			}

			Date.prototype.addDays = function (days = 0) {
				let date = new Date(this.valueOf());
				date.setDate(date.getDate() + +days);
				return date;
			}

			String.parseDate = String.parseDate || String.prototype.parseDate
			String.prototype.parseDate = function (input_format = "dd/mm/yyyy") {
				sDate = this.toString();
				let result;
				if (new RegExp(/(\d{4})(-?)(\d{2})-?(\d{2})/).test(sDate)) {
					let pattern = /(\d{4})(-?)(\d{2})-?(\d{2})/
					let [, year, separator, month, day] = (sDate.match(pattern) || []);
					result = new Date(`${year}-${month}-${day}T00:00:00`);
				} else {
					let pattern = /\b(\d{1,2})(?:(\/)(\d{1,2})(?:\2(\d{2,4}))?)?/
					let [, day, separator, month, year] = (sDate.match(pattern) || []);
					result = new Date(`${year}-${month}-${day}T00:00:00`);
				}
				return result;
			}

			if (!String.prototype.matchAll) {
				String.prototype.matchAll = function (regex) {
					const text = this;
					const matches = [];
					const regexGlobal = new RegExp(regex, "g");

					let match;
					while ((match = regexGlobal.exec(text)) !== null) {
						const capturingGroups = Array.prototype.slice.call(match, 1);
						matches.push(capturingGroups);
					}

					return matches[Symbol.iterator]();
				};
			}

			if (!Object.hasOwnProperty('getPropertyDescriptor')) {
				Object.defineProperty(Object, 'getPropertyDescriptor', {
					value: function (source, key) {
						return source && (Object.getOwnPropertyDescriptor(source.constructor.prototype, key) || Object.getPropertyDescriptor(Object.getPrototypeOf(source), key)) || null;
					},
					writable: false, enumerable: false, configurable: false
				});
			}

			if (!Object.prototype.hasOwnProperty('push')) {
				Object.defineProperty(Object.prototype, 'push', {
					value: function (key, value) {
						this[key] = value;
						return this;
					},
					writable: true, enumerable: false, configurable: false
				});
			}

			//if (!Object.prototype.hasOwnProperty('get')) {
			//    Object.defineProperty(Object.prototype, 'get', {
			//        value: function (key) {
			//            return this[key];
			//        },
			//        writable: true, enumerable: false, configurable: false
			//    });
			//}

			if (!String.prototype.hasOwnProperty('alert')) {
				Object.defineProperty(String.prototype, 'alert', {
					value: function () {
						xover.dom.alert(this)
					},
					writable: true, enumerable: false, configurable: false
				});
			}

			//Object.render = Object.render || Object.prototype.render;
			//if ((Object.getPropertyDescriptor(Object.prototype, 'render') || { writable: true })["writable"]) {
			//    Object.defineProperty(Object.prototype, 'render', {
			//        value: function (...args) {
			//            let source = this.message && typeof (this.message) === 'string' && new String(this.message) || this;
			//            if (typeof (source.alert) === 'function') {
			//                source.alert.apply(source, args)
			//            } else if (source !== this && source.render) {
			//                source.render.apply(source, args)
			//            } else if (source instanceof Attr) {
			//                source.value.render()
			//            } else if (source instanceof Array && source.length) {
			//                let ul = document.cloneNode().createElement("ul");
			//                ul.append(...this.map(el => { let li = document.createElement("li"); li.textContent = el; return li }))
			//                xover.dom.createDialog(ul)
			//            }
			//            if (Object.render) {
			//                return Object.render.apply(this, args)
			//            }
			//        },
			//        writable: true, enumerable: false, configurable: false
			//    })
			//}

			if (!String.prototype.hasOwnProperty('render')) {
				Object.defineProperty(String.prototype, 'render', {
					value: function () {
						let content = this in xover.sources ? xover.sources[this] : this;
						xover.dom.createDialog(content)
					},
					writable: true, enumerable: false, configurable: false
				})
			}

			if (!Response.prototype.hasOwnProperty('render')) {
				Object.defineProperty(Response.prototype, 'render', {
					value: function (target) {
						let source = typeof (this.json) != 'function' && this.json || this.document || !(this.body instanceof ReadableStream) && this.body || this.statusText || {};
						source.render && source.render()
					},
					writable: true, enumerable: false, configurable: false
				});
			}

			if (!Object.prototype.hasOwnProperty('cloneObject')) {
				Object.defineProperty(Object.prototype, 'cloneObject', {
					value: function () {
						return xover.json.merge({}, this);//JSON.parse(JSON.stringify(this));
					},
					writable: false, enumerable: false, configurable: false
				});
			}

			//if (!Object.prototype.hasOwnProperty('filter')) {
			//    Object.defineProperty(Object.prototype, 'filter', {
			//        get: function () {
			//            return function (_filter_function) {
			//                let subset = {}
			//                Object.entries(this).forEach(([key, value]) => {
			//                    if (_filter_function && _filter_function.apply && _filter_function.apply(this, [key, value])) {
			//                        subset[key] = value;
			//                    }
			//                })
			//                return subset;
			//            }
			//        }, set: function (input) {
			//            return;
			//        }, enumerable: false, configurable: false
			//    });
			//}

			if (!Object.prototype.hasOwnProperty('merge')) {
				Object.defineProperty(Object.prototype, 'merge', {
					value: function (...args) {
						let self = this;
						for (let object of args) {
							if (object && typeof (object) == 'object') {
								for (let key in object) {
									if (object[key] && object[key].constructor == {}.constructor) {
										self[key] = Object.prototype.merge.call(self[key] || {}, object[key]);
									} else {
										let new_value = object[key];
										new_value = new_value instanceof Attr ? new_value.value : new_value;
										self[key] = (new_value !== undefined ? new_value : self[key]);
									}
								}
							}
						}
						return self;
					},
					writable: true, enumerable: false, configurable: false
				});
			}

			if (targetWindow.document.implementation.hasFeature("XPath", "3.0")) {
				if (typeof XMLDocument == "undefined") { XMLDocument = Document; }

				if (!Node.prototype.hasOwnProperty('resolveNS')) {
					Object.defineProperty(Node.prototype, 'resolveNS', {
						get: function () {
							let element = this;
							let resolver = element instanceof Document ? element.createNSResolver(element) : element.ownerDocument.createNSResolver(element);

							return function (prefix) {
								let namespace = resolver.lookupNamespaceURI(prefix) || resolver.lookupNamespaceURI(prefix == '_' && '');
								if (namespace == undefined) {
									return null;
								}
								return namespace;

							};
						}
					});
				}

				HTMLTextAreaElement.select = HTMLTextAreaElement.select || HTMLTextAreaElement.prototype.select;
				Node.prototype.selectNodes = function (xpath, resultType = XPathResult.ORDERED_NODE_SNAPSHOT_TYPE) {
					if (this instanceof HTMLTextAreaElement && xpath == undefined) {
						return HTMLTextAreaElement.select.apply(this)
					}
					if ([Node.CDATA_SECTION_NODE, Node.ENTITY_REFERENCE_NODE, Node.ENTITY_NODE, Node.DOCUMENT_TYPE_NODE, Node.NOTATION_NODE].includes(this.nodeType)) {
						return []
					}
					let context = xpath.match(/^\(*\/+/) && (this.document || this instanceof Document && this || this instanceof Attr && this.parentNode || this.ownerDocument.contains(this) && this.ownerDocument) || /*xpath.match(/^\(*(ancestor|parent|\.\.)/) && this instanceof Attr && !this.ownerElement && this.parentNode || */this;
					context = context || this instanceof Node && this || this.document;
					//if (!xpath.match(/[^\w\d\-\_]/g)) {
					//    xpath = `*[${context.resolveNS("") !== null && `namespace-uri()='${context.resolveNS("")}' and ` || ''}name()='${xpath}']`
					//}function collectNamespaces(node) {
					const namespaces = new Map();
					const nsResolver = (function (node) {
						const resolver = node.nodeType === Node.DOCUMENT_NODE ? node.createNSResolver(node) : node.ownerDocument.createNSResolver(node);
						const namespaces = new Map();//collectNamespaces(node);

						return function (prefix) {
							if (!namespaces.has(prefix)) {
								let root = (node.nodeType === Node.DOCUMENT_NODE ? node.documentElement : node.nodeType === Node.ELEMENT_NODE ? node : node.parentNode) || null;
								let namespace = null;
								let descendants = root && typeof (root.getElementsByTagName) === 'function' ? root.getElementsByTagName("*")
									: root && typeof (root.querySelectorAll) === 'function' ? root.querySelectorAll("*") : [];
								for (let el of root ? [root, ...descendants] : []) {
									namespace = el.lookupNamespaceURI(prefix == "_" ? "" : prefix);
									if (namespace) break;
								}
								namespaces.set(prefix, namespace);
							}
							return resolver.lookupNamespaceURI(prefix) || resolver.lookupNamespaceURI(prefix == '_' && '') || namespaces.get(prefix) || xover.spaces[prefix] || "urn:unknown";
						};
					}(context));
					const evaluator = new XPathEvaluator();
					try {
						evaluator.evaluate(xpath, new Comment(), nsResolver, resultType, null);
					} catch (e) {
						if ([e.NOT_SUPPORTED_ERR, e.SYNTAX_ERR].includes(e.code)) {
							xover.selectors.invalidXpath.add(xpath)
							return []
						}
					}
					let matches = [];
					if ([Node.DOCUMENT_FRAGMENT_NODE].includes(this.nodeType)) { //disclaimer: Fragments will throw an error on xpath evaluator. Instead each root node is treated as a single document and there are still some many cases to address
						if (xover.listener.history.overflowed(`selectNodes:${xpath}`, this, 50)) {
							console.warn(`Listener dispatcher overflown`, [`selectNodes:${xpath}`, this])
							return [];
						}
						let fragment = this;//.cloneNode(true);
						let children = new DocumentFragment();
						const temp_doc = fragment.firstElementChild instanceof HTMLElement ? window.document.cloneNode() : new DOMParser().parseFromString("<root/>", 'text/xml');
						if (!temp_doc.firstElementChild) temp_doc.append(new DOMParser().parseFromString('', 'text/html').body.cloneNode());
						let original_root = temp_doc.firstElementChild;
						for (let child of [...fragment.childNodes]) {
							cloned_child = child.cloneNode(true);
							let target = temp_doc;
							if ([Node.TEXT_NODE].includes(child.nodeType)) {
								temp_doc.firstElementChild.replaceChildren(cloned_child);
								target = temp_doc.firstElementChild;
							} else {
								temp_doc.firstElementChild.replaceWith(cloned_child);
							}
							let local_matches = target.selectNodes(xpath, resultType).filter(el => el !== original_root);
							if (local_matches.length) {
								for (let match of local_matches) {
									let selector = match.closest("*").selector//getXPath(match).replace(/^\//,'self::');
									let element = child.closest("*");
									let actualMatch;
									if (!element && match.isEqualNode(child)) {
										actualMatch = child;
									} else if (element && element.matches(selector) && match.isEqualNode(child)) {
										actualMatch = child;
									} else {
										try {
											actualMatch = [...this.querySelectorAll(selector)].filter(el => matches.indexOf(el) == -1)[0];
											if (!actualMatch) {
												console.error(`Node.prototype.selectNodes couldn't match actual node on xpath: ${xpath}`, child)
											} else if (match.nodeType === Node.ATTRIBUTE_NODE) {
												actualMatch = actualMatch.getAttributeNode(match.nodeName);
											} else if (!actualMatch.matches(xpath)) {
												actualMatch = [...actualMatch.childNodes].find(el => el.isEqualNode(child));
											}
										} catch (e) {
											if (xover.session.debug) {
												console.debug('XOver: could not resolve the XPath match', e);
											}
										}
									}
									actualMatch && matches.push(actualMatch);
								}
							}
							//matches = matches.concat(local_matches);
							children.appendChild(cloned_child);
							if (!temp_doc.firstChild) temp_doc.append(original_root);
						}
						xover.listener.history.set(`selectNodes:${xpath}`, this)
						return matches;
					}
					let remove = false;
					//let store = this.ownerDocument.store;
					//let observer = (this.ownerDocument || this).observer;
					if (this instanceof Attr && !this.ownerElement && this.parentNode instanceof Element) {
						//observer && observer.disconnect(0);
						//this.ownerDocument.disconnect(0);
						Element.setAttributeNode.call(this.parentNode, this);
						remove = true;
					}
					//function collectNamespaces(node) {
					//    const namespaces = new Map();

					//    function traverse(current) {
					//        //console.log(xpath)
					//        if (current.nodeType === Node.ELEMENT_NODE && current.hasAttributes()) {
					//            for (let attr of current.attributes) {
					//                if (attr.prefix === "xmlns") {
					//                    namespaces.set(attr.localName, attr.value);
					//                }
					//            }
					//        }
					//        for (let child of current.childNodes) {
					//            traverse(child);
					//        }
					//    }

					//    traverse(node); // Start from the given node (can be document or a subtree)
					//    return namespaces;
					//}
					let selection = new Array;
					let aItems = [];
					try {
						aItems = evaluator.evaluate(xpath, context, nsResolver, resultType, null);
						//let aItems2 //TODO: explore if this option is best performant. Consider it is breaking with $0.stylesheet.single(`//@xo:use-attribute-sets`).selectNodes("//xsl:stylesheet")
						//try {
						//    aItems2 = (context.ownerDocument || context).createExpression(xpath, nsResolver).evaluate(this, resultType, null)
						//} catch (e) {
						//    debugger
						//}
						//if (resultType !== XPathResult.FIRST_ORDERED_NODE_TYPE && aItems.snapshotLength != aItems2.snapshotLength) {
						//    console.log([this, aItems, aItems2, (context.ownerDocument || context).createExpression("*", nsResolver).evaluate(this, resultType, null)], xpath)
						//}
					} catch (e) {
						if (e.code == e.NOT_SUPPORTED_ERR && [Node.DOCUMENT_FRAGMENT_NODE].includes(context.nodeType)) {
							if (xover.session.debug) console.debug('XOver: retrying XPath on the fragment children');
							for (const node of context.children) {
								const results = node.selectNodes(xpath, resultType)
								if (results.length) matches = matches.concat(results);
							}
						} else if (e.NAMESPACE_ERR == e.code || e.message.match(/contains unresolvable namespaces/g)) {
							////let prefixes = xpath.match(/\w+(?=\:)/g);
							////prefixes = [...new Set(prefixes)];
							////for (let prefix of prefixes) {
							////    let target = (context.documentElement || context);
							////    Element.setAttributeNS.call(target, "http://www.w3.org/2000/xmlns/", `xmlns:${prefix}`, nsResolver(prefix));
							////}
							////try {
							////    aItems = (context.ownerDocument || context).evaluate(xpath, context, nsResolver, resultType, null);
							////} catch (e) {
							/*if (!xover.browser.isIOS()) {
									xpath = xpath.replace(RegExp("(?<=::|@|\\/|\||\\[|^|\\()([\\w-_]+):([\\w-_]+|\\*)", "g"), ((match, prefix, name) => `*[namespace-uri()='${nsResolver(prefix)}' and local-name()="${name}"]`));
							}*/
							aItems = evaluator.evaluate(xpath, context instanceof Document ? this : context, nsResolver, resultType, null);
						} else {
							console.error(e)
						}
					} finally {
						if (remove && this instanceof Attr) {
							//this.parentNode.removeAttributeNS(this.namespaceURI, this.localName)
							this.remove({ silent: true });
							//observer && observer.connect();
							//this.ownerDocument.connect()
						}
					}
					if (resultType === XPathResult.FIRST_ORDERED_NODE_TYPE) {
						if (aItems.singleNodeValue) {
							selection[0] = aItems.singleNodeValue;
						}
					} else {
						for (let i = 0; i < aItems.snapshotLength; i++) {
							selection[i] = aItems.snapshotItem(i);
							if (selection[i] instanceof ProcessingInstruction) {
								selection[i] = new xover.ProcessingInstruction(selection[i]);
							}
						}
					}
					selection = selection.concat(matches);

					Object.setPrototypeOf(selection, NodeSet.prototype)
					return selection
				}

				if (!Object.getOwnPropertyDescriptor(Node.prototype, 'metaNodes')) {
					Object.defineProperty(Node.prototype, 'metaNodes', {
						get: function () {
							return xover.xml.getMetaNodes.call(this);
						},
						set: function (input) {
							this._metaNodes = input;
						}
					})
				}

				Object.defineProperties(File.prototype, {
					mimeType: {
						get: function () {
							let mime_type = `${this.type || ""}`.split(";")[0].trim().toLowerCase();
							let extension = `${this.name || ""}`.split(".").pop().toLowerCase();

							if (!mime_type || mime_type == "application/octet-stream") {
								mime_type = xover.mimeTypes[extension]?.split(",")[0] || "text/plain";
							}

							if (mime_type == "application/xslt+xml" || mime_type == "text/xsl") {
								mime_type = "application/xml";
							}

							return mime_type;
						}
					},

					bodyType: {
						get: function () {
							let mime_type = this.mimeType;

							if (mime_type.indexOf("json") != -1) return "json";
							if (mime_type.indexOf("html") != -1) return "html";
							if (mime_type.indexOf("xml") != -1 || mime_type.indexOf("xsl") != -1) return "xml";
							if (mime_type.startsWith("image/") || mime_type.startsWith("video/") || mime_type.startsWith("audio/")) return "blob";

							return "text";
						}
					},

					body: {
						get: async function () {
							let content = await this.text();

							switch (this.bodyType) {
								case "json":
									return xover.json.tryParse(content);

								case "html":
									return xover.string.toHTML(content);

								case "xml":
									return await xover.xml.createDocument(content, {
										mime_type: this.mimeType
									});

								case "blob":
									return this;

								default:
									return new Text(content);
							}
						}
					}
				})

				if (!File.hasOwnProperty("from")) {
					Object.defineProperty(File, 'from', {
						enumerable: false,
						value: function (body, name = '', config = { type: body.type }) {
							let content = body;
							if (body instanceof File) {
								return body;
							} else if (body instanceof Blob) {
								config.type ||= body.type || "application/octet-stream";
								content = body;
							} else if (body instanceof XMLDocument) {
								config.type = config.type || "application/xml";
								content = body.toString();
							} else if (body instanceof Document) {
								config.type = config.type || "text/html";
								content = body.documentElement?.outerHTML || body.toString();
							} else if (body instanceof DocumentFragment) {
								config.type = config.type || "text/html";
								content = [...body.childNodes].map(node => node.outerHTML || node.textContent || '').join('');
							} else if (body instanceof Element) {
								config.type = config.type || (body.namespaceURI == "http://www.w3.org/1999/xhtml" ? "text/html" : "application/xml");
								content = body.outerHTML;
							} else if (body instanceof Node) {
								config.type = config.type || "text/plain";
								content = body.textContent || body.toString();
							} else if (body?.constructor === {}.constructor || body?.constructor === [].constructor) {
								config.type = config.type || "application/json";
								content = JSON.stringify(body, null, "\t");
							} else {
								config.type = config.type || "text/plain";
								content = `${body ?? ''}`;
							}

							return new File([content], name, {
								type: config.type,
								lastModified: Date.now()
							});
						}
					})
				}

				Object.defineProperty(File.prototype, 'toString', {
					enumerable: false,
					value: async function () {
						return await this.text();
					}
				});

				if (!Document.prototype.hasOwnProperty("relatedDocuments")) {
					Object.defineProperty(Document.prototype, 'relatedDocuments', {
						enumerable: false,
						get: function () {
							return this.selectNodes(`//comment()[starts-with(.,'ack:imported-from')]`).map(comment => comment.textContent.replace(/^ack:imported-from "|" ===>+\s*$/g, '')).map(href => xover.sources[href]);
						}
					})
				}

				if (!Document.prototype.hasOwnProperty("dependants")) {
					Object.defineProperty(Document.prototype, 'dependants', {
						get: function () {
							let dependants = new Set();
							if (!Object.hasOwnProperty(this, "dependants")) {
								Object.defineProperty(this, 'dependants', {
									get: function () {
										return dependants;
									}
								})
							}
							return dependants;
						}
					})
				}

				if (!Document.prototype.hasOwnProperty("ownerIframe")) {
					Object.defineProperty(Document.prototype, 'ownerIframe', {
						enumerable: false,
						get: function () {
							const documentWindow = this.defaultView;
							for (const iframe of window.parent.document.querySelectorAll('iframe')) {
								if (iframe.contentWindow === documentWindow) {
									return iframe; // Found the containing iframe
								}
							}
							return null;
						}
					})
				}

				Document.createElement = Document.createElement || Document.prototype.createElement;
				Document.prototype.createElement = function (tag, options = {}) {
					const element = Document.createElement.call(this, tag, options);
					if (options.constructor === {}.constructor) delete options["is"];
					for (const [key, value] of Object.entries(options || {})) {
						if (value === null) continue;
						if (instanceOf.call(value, Attr)) {
							element.setAttributeNode(value.cloneNode(true));
						} else {
							element.setAttribute(key, value)
						}
					}
					return element;
				}

				Document.createElementNS = Document.createElementNS || Document.prototype.createElementNS;
				Document.prototype.createElementNS = function (NS, tag, options = {}) {
					const element = Document.createElementNS.call(this, NS, tag, options);
					if (options.constructor === {}.constructor) delete options["is"];
					for (const [key, value] of Object.entries(options || {})) {
						element.setAttribute(key, value)
					}
					return element;
				}

				Document.download = Document.download || Document.prototype.download
				Document.prototype.download = async function (filename, type = "text/plain") {
					// TODO: Convert xson to json
					let source = this.source
					let suggestedName = filename || (instanceOf.call(source, xover.Source) ? (source.tag || "") : "");

					let content = this.toString()

					if (!filename && window.showSaveFilePicker) {
						let handle = await window.showSaveFilePicker({
							suggestedName,
							types: [{
								description: "Download file",
								accept: { [type]: ["." + (suggestedName.split(".").pop() || "txt")] }
							}]
						})

						let writable = await handle.createWritable()
						await writable.write(content)
						await writable.close()
						return
					}

					const blob = new Blob([content], { type })
					const url = URL.createObjectURL(blob)
					const document = window.document
					const a = document.createElement('a')
					a.href = url
					a.download = suggestedName
					document.body.append(a)
					a.click()

					a.remove()
					URL.revokeObjectURL(url)
				}

				Object.defineProperty(Document.prototype, 'ready', {
					enumerable: false,
					get: async function () {
						try {
							const self = this;
							if (!self.firstChild) {
								if (self.source) {
									//self.observe();
									await self.fetch();
								}
							}
							return self;
						} catch (e) {
							if (e instanceof Response && e.status == 499) {
								e = ''
							}
							return Promise.reject(e)
						}
					}
				})

				Object.defineProperty(XMLDocument.prototype, 'ready', {
					enumerable: false,
					get: async function () {
						const self = this;
						try {
							if (!self.firstChild) {
								if (self.source) {
									//self.observe();
									await self.fetch();
									if (!self.firstChild) {
										self.appendChild(window.document.createComment("ack:no-content"))
									}
								}
							}
							await xover.xml.initialize.call(self);
							return self;
						} catch (e) {
							return Promise.reject(e)
						}
					}
				})

				if (!Document.prototype.hasOwnProperty('globals')) {
					Object.defineProperty(Document.prototype, 'globals', {
						get: function () {
							if (!Object.hasOwnProperty(this, "globals")) {
								const globals = document.createDocumentFragment();
								Object.defineProperty(this, 'globals', {
									value: globals
									, writable: true
								})
							}
							return this.globals;
						}
					});
				}

				if (!Document.prototype.hasOwnProperty('settings')) {
					Object.defineProperty(Document.prototype, 'settings', {
						get: function () {
							let settings = {};
							if (!Object.hasOwnProperty(this, "settings")) {
								let url = this.url;
								return url && url.settings || settings;
							}
							return settings;
						}
					});
				}

				if (!Document.prototype.hasOwnProperty('requests')) {
					Object.defineProperty(Document.prototype, 'requests', {
						get: function () {
							return this.source && this.source.url && this.source.url.requests;
						}
					});
				}

				if (!Document.prototype.hasOwnProperty('request')) {
					Object.defineProperty(Document.prototype, 'request', {
						get: function () {
							return xover.requests.get(this);
						}
					});
				}

				if (!Document.prototype.hasOwnProperty('url')) {
					Object.defineProperty(Document.prototype, 'url', {
						get: function () {
							return this.source && this.source.url || '';
						}, set: function (input) {
							if (this.source) this.source.url = input;
						}
					});
				}

				Object.defineProperty(Document.prototype, 'tags', {
					get: function () {
						return this.source && this.source.tags || (this.url || {}).tags;
					}
				});
				for (let prop of ['hash', 'href', 'resource']) { //'hash', 'host', 'hostname', 'href', 'origin', 'parameters', 'password', 'pathname', 'port', 'protocol', 'resource', 'search', 'searchParams', 'username'
					Object.defineProperty(Document.prototype, prop, {//leaving only the most important. host prop interferes with document's container
						get: function () {
							return (this.url || {})[prop];
						},
						set: function (input) {
							return this.url[prop] = input;
						}
					})
				}

				xover.xml.Observer = new MutationObserver(async function (mutationList, observer) {
					let mutated_targets = new MutationSet(...mutationList).consolidate();
					if (!mutated_targets.size) return;
					//observer.disconnect()
					let [first_node] = mutated_targets.keys();
					let self = first_node instanceof Document || first_node instanceof XMLDocument ? first_node : first_node.ownerDocument;
					if (!(self && self.firstElementChild)) return;
					let sections = xover.site.sections.filter(el => {
						let scope_document = xover.references.scopeDocument.call(el);
						let stylesheet = el.stylesheet;
						return scope_document === self
							|| stylesheet === self
							|| ((stylesheet || {}).relatedDocuments || []).flat().find(item => item == self)
					}).sort(el => el.contains(document.activeElement) && -1 || 1);
					let active_element = event && event.srcElement instanceof Element && event.srcElement || window.document.activeElement || window.document.createElement('p');;

					if (instanceOf.call(event, InputEvent)) await xover.delay(1);

					//mutationList = mutationList.filter(mutation => !mutation.target.silenced && !mutation.target.disconnected && !(mutation.type == 'attributes' && mutation.target.getAttributeNS(mutation.attributeNamespace, mutation.attributeName) === mutation.oldValue || mutation.type == 'childList' && [...mutation.addedNodes, ...mutation.removedNodes].filter(item => !item.nil).length == 0) && !["http://panax.io/xover", "http://www.w3.org/2000/xmlns/"].includes(mutation.attributeNamespace))//.filter(mutation => !(mutation.target instanceof Document));

					let mutation_event = new xover.listener.Event('mutate', { document: self, srcElement: active_element, mutations: mutated_targets }, self);
					window.dispatchEvent(mutation_event);
					mutated_targets = (mutation_event.detail || {}).hasOwnProperty("returnValue") ? new Map(mutation_event.detail.returnValue || []) : mutated_targets;

					//let node_event = new xover.listener.Event('change', { srcElement: active_element }, self);
					//window.dispatchEvent(node_event);
					//if (node_event.defaultPrevented) return;

					for (const [target, mutation] of [...mutated_targets]) {
						/*Known issues: Mutation observer might break if interrupted and page is reloaded. In this case, closing and reopening tab might be a solution. */
						let node_event = new xover.listener.Event('change', { srcElement: active_element, target, removedNodes: mutation.removedNodes, addedNodes: mutation.addedNodes, attributes: mutation.attributes }, target);
						window.dispatchEvent(node_event);
						if (node_event.defaultPrevented) {
							mutated_targets.delete(target);
							continue;
						}

						if (mutation.removedNodes.length) {
							if (typeof (target.getAttributeNS) === 'function' && !target.getAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "nil") && !(target.firstElementChild || target.textContent)) {
								target.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:nil", "true");
							}
						}

						if (mutation.addedNodes.length) {
							let node_event = new xover.listener.Event('appendTo', { srcElement: active_element, addedNodes: mutation.addedNodes }, target);
							window.dispatchEvent(node_event);
							if (node_event.defaultPrevented) mutation.addedNodes.splice(0);
							if (target.nodeType === Node.ELEMENT_NODE && target.getAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "nil") && (target.firstElementChild || target.textContent)) {
								target.removeAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "nil");
							}
						}
						for (let [index, el] of [...mutation.addedNodes].entries()) {
							let node_event = new xover.listener.Event('append', { srcElement: active_element, target }, el);
							window.dispatchEvent(node_event);
							if (node_event.defaultPrevented) mutation.addedNodes.splice(index, 1);
							el.selectNodes("descendant-or-self::*[not(contains(namespace-uri(),'www.w3.org'))][not(@xo:id)]").forEach(el => el.seed());
						}

						if (mutation.removedNodes.length) {
							let node_event = new xover.listener.Event('removeFrom', { srcElement: active_element, removedNodes: mutation.removedNodes }, target);
							window.dispatchEvent(node_event);
							if (node_event.defaultPrevented) mutation.removedNodes.splice(0);
						}
						for (let el of [...mutation.removedNodes]) {
							let node_event = new xover.listener.Event('remove', { srcElement: active_element, target }, el);
							window.dispatchEvent(node_event);
							if (node_event.defaultPrevented) mutation.removedNodes.splice(index, 1);
							el.selectNodes("descendant-or-self::*[not(contains(namespace-uri(),'www.w3.org'))][not(@xo:id)]").forEach(el => el.seed());
						}

						for (let [namespace, attributes] of Object.entries(mutation.attributes || {})) {
							for (let [attribute_name, [attribute, old_value]] of Object.entries(attributes)) {
								let current_value = (attribute.nil && old_value == null || !attribute.nil) ? attribute.value : null;
								if (String(current_value) === String(old_value)) continue;
								let node_event = new xover.listener.Event('change', { srcElement: active_element, element: target, attribute, value: current_value, old: old_value, removedNodes: mutation.removedNodes, addedNodes: mutation.addedNodes, attributes: mutation.attributes }, attribute);
								window.dispatchEvent(node_event);
								if (attribute.inert || node_event.defaultPrevented || current_value == null && target.hasAttributeNS(attribute.namespaceURI, attribute.localName)) delete (mutation.attributes[attribute.namespaceURI] || {})[attribute.localName];
								if (!Object.keys(mutation.attributes[attribute.namespaceURI] || {}).length) {
									delete mutation.attributes[attribute.namespaceURI];
								} else {
									//for (let field of [...document.querySelectorAll(`*[xo-slot${attribute.namespaceURI ? '*=":' : '="'}${attribute_name}"]:not([onchange],[type=checkbox],[type=radio])[value]:not([value="${current_value}"]), form *[name${attribute.namespaceURI ? '*=":' : '="'}${attribute_name}"]:not([type=checkbox],[type=radio])[value]:not([value="${current_value}"])`)].filter(el => el.value !== current_value && el.scope === attribute)) {
									//    field.setAttribute("value", current_value)
									//}
								}
								delete attribute.inert;
							}
						}

						if (target instanceof Document && [...target.childNodes].every(el => mutation.addedNodes.includes(el))) {
							let node_event = new xover.listener.Event('load', {}, target);
							window.dispatchEvent(node_event);
							if (mutation.removedNodes.length && (target.firstElementChild || {}).namespaceURI == xover.spaces["xsl"]) {
								const changes = xover.xml.getDifferences(target.childNodes[0], mutation.removedNodes[0]);
								for (let [[current, change]] of changes) {
									const target = current.closest("*");
									if (current.nodeType === Node.ATTRIBUTE_NODE) {
										target.setAttribute("xo-swap", target.getAttribute("xo-swap") || "");
										target.setAttribute("xo-swap", target.getAttribute("xo-swap").split(/\s+/).filter(Boolean).concat([`@${change.nodeName}`]).distinct().join(" "));
									}
								}
							}
						}
					}
					if (![...mutated_targets.values()].some(config => Object.values(config).some(arr => Object.values(arr).length))) return;
					const pending = new Set()
					function track(p) {
						pending.add(p)
						setWorkingOn();
						p.finally(() => {
							pending.delete(p)
							if (pending.size == 0) {
								!(active_element instanceof HTMLBodyElement) &&
									active_element instanceof HTMLElement &&
									active_element.classList.remove("xo-working")
							}
						})
						return p
					}

					function setWorkingOn() {
						!(active_element instanceof HTMLBodyElement) &&
							active_element instanceof HTMLElement &&
							active_element.classList.add("xo-working")
					}

					let renders = [];
					for (let section of sections) {
						if (!section.checkVisibility()) continue;
						let parentSection = section.section;
						if (sections.includes(parentSection)) {
							parentSection.render().then(() => track(section.render()));
						} else {
							track(section.render());
						}
					}
					if (xover.stores.active.document === (self.ownerDocument || self)) {
						track(xover.stores.active.render())
					}
					Promise.allSettled(renders).then(() => {
						if (active_element.ownerDocument && !active_element.ownerDocument.contains(active_element)) {
							active_element = document.activeElement || document.documentElement
						}
						active_element instanceof HTMLElement && [...active_element.querySelectorAll(".xo-working")].concat([active_element]).forEach(element => element.classList.remove("xo-working"))
					})
				})

					xover.listener.on(`mutate::xsl:*`, function ({ event, mutations }) {
					if (!(event || {}).defaultPrevented) {
						mutations.clear()
					}
				})

				if (!Node.prototype.hasOwnProperty('observe')) {
					let simple_change_observer = async function (mutationList, observer) {
						let mutated_targets = new MutationSet(...mutationList).consolidate(function () { });
						if (!mutated_targets.size) return;
						let active_element = event && event.srcElement instanceof Element && event.srcElement || window.document.activeElement || window.document.createElement('p');
						for (const [target, mutation] of [...mutated_targets]) {
							/*Known issues: Mutation observer might break if interrupted and page is reloaded. In this case, closing and reopening tab might be a solution. */
							let node_event = new xover.listener.Event('change', { srcElement: target, target, value: target.value }, target);
							window.dispatchEvent(node_event);
						}
					}

					Node.prototype.observe = function (...args) {
						let config = { characterData: true, attributes: true, childList: true, subtree: true, attributeOldValue: true, characterDataOldValue: true }
						let observer, default_observer = xover.xml.Observer;
						for (arg of args.filter(Boolean)) {
							if (arg.constructor == {}.constructor) {
								config = arg
							} else if (typeof (arg) == 'function') {
								observer = arg
							}
						}
						observer = observer || (config.attributeFilter && config.attributeFilter.length == 1 && config.attributeFilter.includes("value")) ? simple_change_observer : default_observer;
						let self = this;
						if (self.observer && self.observer.hasOwnProperty('observer')) {
							self.connect()
							return;
						}
						const callback = typeof observer == 'function' ? observer : null;
						if (!((observer.constructor || {}).name == 'MutationObserver')) {
							observer = new MutationObserver(observer)
						}
						observer.observe(self, config);
						let source_found = false;
						if (this.nodeType === Node.DOCUMENT_NODE && (this.namespaceURI || '').indexOf("http://www.w3.org") !== 0) {
							this.seed();
							for ([key, node] of [...xover.sources]) {
								if (node === this) {
									source_found = true;
									break;
								}
							}
							if (!source_found) {
								let source_id = xover.cryptography.generateUUID()
								xover.sources[source_id] = this;
							}
						}
						const _observer = { observer }
						if (!self.hasOwnProperty('observer')) {
							Object.defineProperty(self, 'observer', {
								get: function () {
									return _observer;
								}
							})
						}
						if (!self.observer.hasOwnProperty('disconnect')) {
							Object.defineProperty(self.observer, 'disconnect', {
								value: function (ms = 1) {
									_observer.disconnected = true;
									let mutations = observer.takeRecords()
									observer.disconnect();
									if (ms || mutations.length) {
										xover.delay(ms || 1).then(async () => {
											ms && observer.observe(self, config);
											mutations.length && callback && callback(mutations, observer);
										});
									}
								},
								writable: false, enumerable: false, configurable: false
							});
						}
						if (!self.observer.hasOwnProperty('connect')) {
							Object.defineProperty(self.observer, 'connect', {
								value: function () {
									delete _observer.disconnected;
										observer.observe(self, config);
								},
								writable: false, enumerable: false, configurable: false
							});
						}
					}
				}

				Node.prototype.selectSingleNode = function (xpath) {
					if (!xpath) {
						return null;
					}
					xpath = xpath.replace(/&quot;/gi, '"');
					let namespace = this.resolveNS("");
					//if (!xpath.match(/[^\w\d\-\_]/g) && namespace) {
					//    xpath = `*[namespace-uri()='${namespace}' and name()='${xpath}']`
					//}
					let scope = this instanceof Node && this || this.document;
					let xItems = scope.selectNodes(xpath, XPathResult.FIRST_ORDERED_NODE_TYPE);
					if (xItems.length > 0) { return xItems[0]; }
					else { return null; }
				}
				Node.prototype.select = Node.prototype.selectNodes;
				Node.prototype.single = Node.prototype.selectSingleNode;
				Node.prototype.selectAll = Node.prototype.selectNodes;
				Node.prototype.selectFirst = Node.prototype.selectSingleNode;
				HTMLTextAreaElement.prototype.select = Node.prototype.selectNodes;

				HTMLInputElement.select = HTMLInputElement.select || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'select');
				Object.defineProperty(HTMLInputElement.prototype, 'select', {
					value: function (...args) {
						if (!args.length) {
							return HTMLInputElement.select && HTMLInputElement.select.value.apply(this, args);
						} else {
							return Node.prototype.select.apply(this, args)
						}
					}
				})

				HTMLSelectElement.select = HTMLSelectElement.select || Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'select');
				Object.defineProperty(HTMLSelectElement.prototype, 'select', {
					value: function (...args) {
						if (!args.length) {
							return HTMLSelectElement.select && HTMLSelectElement.select.value.apply(this, args);
						} else {
							return Node.prototype.select.apply(this, args)
						}
					}
				})

				Element.querySelector = Element.querySelector || Object.getOwnPropertyDescriptor(Element.prototype, 'querySelector');
				Object.defineProperty(Element.prototype, 'querySelector', {
					value: function (...args) {
						try {
							return Element.querySelector && Element.querySelector.value.apply(this, args);
						} catch (e) {
							if (instanceOf.call(e, DOMException) && e.name == 'SyntaxError') {
								return null
							}
						}
					}
				})

				Element.prototype.createNode = function (node_description) {
					let node = xover.xml.createNode(node_description)
					//this.append(node);
					return node;
				}

				Node.contains = Node.contains || Object.getOwnPropertyDescriptor(Node.prototype, 'contains');
				Object.defineProperty(Node.prototype, 'contains', {
					value: function (...args) {
						let selector = args[0];
						if (!selector) return false;
						try {
							if (Node.contains && Node.contains.value && (!selector || instanceOf.call(selector, Node))) {
								return args.find(el => el === this) || Node.contains.value.apply(this.contentDocument || this.content || this, args.map(arg => arg.ownerElement || arg.parentNode || arg));
							}
							return this.matches(selector) || !!this.querySelector(selector) || null
						} catch (e) {
							if (e.message.indexOf('not a valid selector') != -1) {
								try {
									return !!this.selectFirst(`.//${selector}`)
								} catch (e) {
									return null;
								}
							}
						}
					}
				})

				Element.sortChildrenByAttr = Element.sortChildrenByAttr || Object.getOwnPropertyDescriptor(Element.prototype, 'sortChildrenByAttr');
				Object.defineProperty(Element.prototype, 'sortChildrenByAttr', {
					writable: true,
					value: function (attr) {
						let swapped = true;
						let parentNode = this;
						let max = parentNode.selectNodes(`*/@${attr}`).map(Number).reduce(Max, 0);
						if (!max) return;
						while (swapped) {
							swapped = false
							for (let node of parentNode.children) {
								let next = node.nextElementSibling;
								if (!next) continue

								let a = Number(node.getAttribute(attr) || max);
								let b = Number(next.getAttribute(attr) || max);

								if (a > b) {
									node.before(next)
									swapped = true
								}
							}
						}
					}
				})

				Node.find = Node.find || Object.getOwnPropertyDescriptor(Node.prototype, 'find');
				Object.defineProperty(Node.prototype, 'find', {
					value: function (...args) {
						let selector = args[0];
						try {
							if (Node.find && Node.find.value) {
								return Node.find.value.apply(this, args);
							}
							return this.matches(selector) && this || this.querySelector(selector) || null
						} catch (e) {
							if (e.message.indexOf('not a valid selector') != -1) {
								try {
									return this.selectFirst(`.//${selector}`)
								} catch (e) {
									return null;
								}
							}
						}
					}
				})

				Node.findAll = Node.findAll || Object.getOwnPropertyDescriptor(Node.prototype, 'findAll');
				Object.defineProperty(Node.prototype, 'findAll', {
					value: function (...args) {
						let selector = args[0];
						try {
							if (Node.findAll && Node.findAll.value) {
								return Node.findAll.value.apply(this, args);
							}
							return new NodeSet(...(this.matches(selector) && [this] || [])).concat(...this.querySelectorAll(selector)) || []
						} catch (e) {
							if (e.message.indexOf('not a valid selector') != -1) {
								try {
									return new NodeSet(...(this.matches(selector) && [this] || [])).concat(this.selectAll(`.//${selector}`))
								} catch (e) {
									return null;
								}
							}
						}
					}
				})

				Node.host = Node.host || Object.getOwnPropertyDescriptor(Node.prototype, 'host');

				const host_handler = {
					get: function () {
						let host = null;

						if (instanceOf.call(this, Attr)) {
							host = this.ownerElement?.host || null;
						}
						else if (instanceOf.call(this, Document)) {
							host = this.defaultView?.frameElement || null;
						}
						else {
							let current = this;

							while (current) {
								current = instanceOf.call(current, ShadowRoot)
									? current.host
									: current.parentNode;

								if (!current) break;

								if (instanceOf.call(current, Document)) {
									host = current;
									break;
								}

								if (instanceOf.call(current, Element)) {
									const registry =
										current.ownerDocument?.defaultView?.customElements
										|| customElements;

									if (registry.get(current.localName)) {
										host = current;
										break;
									}
								}
							}
						}

						Object.defineProperty(this, 'host', {
							value: host,
							writable: true,
							configurable: true,
							enumerable: false
						});

						return host;
					},

					set: function (input) {
						Object.defineProperty(this, 'host', {
							value: input,
							writable: true,
							configurable: true,
							enumerable: false
						});
					}
				};

				Object.defineProperty(Node.prototype, 'host', host_handler);

				// HTMLAnchorElement ya tiene un .host nativo de URL.
				Object.defineProperty(HTMLAnchorElement.prototype, 'host', host_handler);

				HTMLCollection.filter = HTMLCollection.filter || Object.getOwnPropertyDescriptor(HTMLCollection.prototype, 'filter');
				Object.defineProperty(HTMLCollection.prototype, 'filter', {
					value: function (...args) {
						if (typeof (args[0]) === 'string') {
							return [...this].filter(el => el.selectSingleNode(args[0]))
						} else if (typeof (args[0]) === 'function') {
							return [args[0].apply(this, [this].concat([1, 2, 3].slice(1))) && this || null].filter(Boolean);
						}
					}
				})

				const xo_handler_toArray = {
					value: function () {
						return new NodeSet(...this);
					}, writable: true, enumerable: false, configurable: false
				}

				if (!HTMLCollection.prototype.hasOwnProperty('toArray')) Object.defineProperty(HTMLCollection.prototype, 'toArray', xo_handler_toArray);

				if (!HTMLAllCollection.prototype.hasOwnProperty('toArray')) Object.defineProperty(HTMLAllCollection.prototype, 'toArray', xo_handler_toArray);

				if (!HTMLOptionsCollection.prototype.hasOwnProperty('toArray')) Object.defineProperty(HTMLOptionsCollection.prototype, 'toArray', xo_handler_toArray);

				if (!HTMLFormControlsCollection.prototype.hasOwnProperty('toArray')) Object.defineProperty(HTMLFormControlsCollection.prototype, 'toArray', xo_handler_toArray);

				if (!Array.prototype.hasOwnProperty('toArray')) Object.defineProperty(Array.prototype, 'toArray', { value: function () { return this } });

				if (!NodeList.prototype.hasOwnProperty('toArray')) Object.defineProperty(NodeList.prototype, 'toArray', xo_handler_toArray);

				if (!NamedNodeMap.prototype.hasOwnProperty('toArray')) Object.defineProperty(NamedNodeMap.prototype, 'toArray', xo_handler_toArray);

				NodeList.filter = NodeList.filter || Object.getOwnPropertyDescriptor(NodeList.prototype, 'filter');
				Object.defineProperty(NodeList.prototype, 'filter', {
					value: function (...args) {
						if (typeof (args[0]) === 'string') {
							return [...this].filter(el => el.matches(args[0]))
						} else if (typeof (args[0]) === 'function') {
							return Array.prototype.filter.apply(this, args);
						}
					}
				})
				//if (!Text.prototype.hasOwnProperty('ownerElement')) Object.defineProperty(Text.prototype, 'ownerElement', {
				//    get: function () {
				//        return this.parentNode
				//    }
				//});

				const xo_handler_Nodes = {
					get: function () {
						return new NodeSet(this);
					}
				}

				if (!NamedNodeMap.prototype.hasOwnProperty('forEach')) Object.defineProperty(NamedNodeMap.prototype, 'forEach', {
					value: function (fn) {
						return [...this].forEach(fn)
					}
				});

				if (!Array.prototype.hasOwnProperty('Nodes')) Object.defineProperty(Array.prototype, 'Nodes', xo_handler_Nodes);

				if (!Array.prototype.hasOwnProperty('toNodeSet')) Object.defineProperty(Array.prototype, 'toNodeSet', xo_handler_Nodes);

				if (!NodeList.prototype.hasOwnProperty('toNodeSet')) Object.defineProperty(NodeList.prototype, 'toNodeSet', xo_handler_Nodes);

				if (!NamedNodeMap.prototype.hasOwnProperty('toNodeSet')) Object.defineProperty(NamedNodeMap.prototype, 'toNodeSet', xo_handler_Nodes);

				if (!NamedNodeMap.prototype.hasOwnProperty('filterNS')) Object.defineProperty(NamedNodeMap.prototype, 'filterNS', {
					value: function (...namespaces) {
						return [...this].filter(item => namespaces.includes(item.namespaceURI))
					}
				})

				if (!NamedNodeMap.prototype.hasOwnProperty('getNamespaces')) Object.defineProperty(NamedNodeMap.prototype, 'getNamespaces', {
					value: function () {
						return [...this].map(item => item.namespaceURI).distinct()
					}
				})

				Node.prototype.filter = function (...args) {
					if (typeof (args[0]) === 'string') {
						if (this.selectSingleNode(args[0])) {
							return [this]
						} else {
							return [];
						}
					} else if (typeof (args[0]) === 'function') {
						return [args[0].apply(this, [this].concat([1, 2, 3].slice(1))) && this || null].filter(Boolean);
					}
				}

				Object.defineProperty(URL.prototype, 'matches', {
					value: function (...args) {
						let predicate = args.pop();
						try {
							predicate = instanceOf.call(predicate, URL) ? predicate : new xover.URL(predicate, this);
							const matchesURL = (url, request) => {
								const { protocol, resource, searchParams, hash } = url;
								const tags = request && request.tags || url.tags || event && event.detail && event.detail.tags || new Set();
								return protocol == predicate.protocol
									&& (!predicate.pathname[1] || resource.matches(predicate.resource))
									&& (!predicate.hash || tags.has(predicate.hash) || hash.matches(predicate.hash))
									&& (!predicate.searchParams.size || [...predicate.searchParams].every(([key, predicate]) => searchParams.has(key) && (!predicate || searchParams.get(key).matches(predicate))));
							};
							if (matchesURL(this)) return true;
							let source = this.source || this.request && this.request.source;
							return !!(source && source.url && [...source.url.requests.values()].some(request => request && request.url && request.url !== this && matchesURL(request.url, request)));
						} catch (e) {
							return false
						}
						//if (predicate[0] == '#') {
						//    if (tag == predicate || predicate == tag.split(/[:\?~]/)[0]) {
						//        return true;
						//    }
						//    return false;
						//}
						return false;
					}
				})

				const request_response_matches = function (args) {
					if (!args) return true;
					for (let arg of args.split("|")) {
						let [predicate, hash] = arg.split(/#/g);
						hash = hash ? `#${hash}` : '';
						let body = this instanceof Request ? this.target : this.body;
						if ((!predicate || predicate && (this.url.matches(predicate) || body && typeof (body.matches) === 'function' && body.matches(predicate))) && (!hash || hash && (this.tags.has(hash) || this.target === xover.sources[hash]))) {
							return true
						}
					}
					return false;
				}

				Object.defineProperty(Request.prototype, 'matches', {
					value: request_response_matches
				})

				Object.defineProperty(Response.prototype, 'matches', {
					value: request_response_matches
				})

				Element.matches = Element.matches || Object.getOwnPropertyDescriptor(Element.prototype, 'matches');
				Object.defineProperty(Element.prototype, 'matches', {
					value: function (...args) {
						let node = this;
						let remove = false;
						let matches = false;
						if (!this.parentNode && this.formerParentNode) {
							remove = true;
							let selector = this.formerParentNode.selector;
							let document_copy = this.formerParentNode.nodeType === Node.DOCUMENT_NODE ? this.formerParentNode.cloneNode(true) : this.formerParentNode.ownerDocument.cloneNode(true);
							document_copy.disconnect()
							let target_copy = document_copy;
							if (selector) {
								try {
									target_copy = document_copy.querySelector(selector);
								} catch (e) {
									target_copy = typeof (document_copy.selectFirst) === 'function' ? document_copy.selectFirst(selector) : null;
								}
							}
							if (target_copy && target_copy.nodeType === Node.DOCUMENT_NODE && target_copy.documentElement) {
								target_copy.replaceChild(node, target_copy.documentElement)
							} else if (target_copy && typeof (target_copy.insertBefore) === 'function') {
								target_copy.insertBefore(node, null)
							}
						}
						try {
							//if (args[0].match(/\/|@/)) {
							//    throw new DOMException('not a valid selector');
							//}
							if (event instanceof CustomEvent && ['click', 'mousemove', 'mouseup', 'mouseout'].includes(event.type)) {
								matches = Element.closest && Element.closest.value.apply(node, args);
							} else {
								matches = Element.matches && Element.matches.value.apply(node, args);
							}
						} catch (e) {
							let key = args[0];
							if ((e.name === 'SyntaxError' || e.message.indexOf('not a valid selector') != -1) && !xover.selectors.invalidXpath.has(key)) {
								/*node = node.parentNode || node.formerParentNode;*/
								let return_value = !![node.selectNodes('self::*|ancestor::*').reverse(), node.ownerDocument].flat().find(el => {
									try {
										return el && el.selectNodes(el instanceof Document && key.replace(/^self::/, '') || key).includes(this)
									} catch (e) {
										console.warn(`Not a valid xpath was provided: ${key}`)
									}
								});
								matches = return_value;
							}
						}
						if (remove) this.remove();
						return matches;
					}
				})

				Object.defineProperty(DocumentFragment.prototype, 'matches', {
					value: function () {
						return false;
					}
				})

				Object.defineProperty(Document.prototype, 'matches', {
					value: function (...args) {
						let predicate = args.pop();
						let tag = this.tag || event && event.detail && event.detail.tag || '';
						let document = this;
						if (predicate[0] == '#' && this.tags) {//TODO: tags should be calculated from url
							if (this.tags.has(predicate) || [...this.tags].map(tag => tag.split(/[:\?~]/)[0]).indexOf(predicate) != -1) {
								return true;
							}
							return false;
						}
						return !["appendTo"].includes((event || {}).type) && document.childElementCount && [...document.childNodes].some(node => typeof (node.matches) == 'function' && node.matches(predicate));
					}
				})

				Object.defineProperty(xover.Store.prototype, 'matches', {
					value: function (...args) {
						let predicate = args.pop();
						let tag = this.tag || event && event.detail && event.detail.tag || '';
						let document = this.document;
						if (predicate[0] == '#') {
							if (tag == predicate || predicate == tag.split(/[:\?~]/)[0]) {
								return true;
							}
							return false;
						}
						return !["appendTo"].includes((event || {}).type) && document.childElementCount && [...document.childNodes].some(node => typeof (node.matches) == 'function' && node.matches(predicate));
					},
					writable: true, enumerable: false, configurable: true
				})

				Attr.matches = Attr.matches || Object.getOwnPropertyDescriptor(Attr.prototype, 'matches');
				Object.defineProperty(Attr.prototype, 'matches', {
					value: function (...args) {
						let node = this;
						try {
							if (!(Attr.matches && node.ownerElement instanceof HTMLElement)) {
								throw new DOMException('not a valid selector');
							}
							return (Attr.matches || {}).value && Attr.matches.value.apply(node, args);
						} catch (e) {
							try {
								let key = args[0];
								if ((e.name === 'SyntaxError' || e.message.indexOf('not a valid selector') != -1) && !xover.selectors.invalidXpath.has(key)) {
									let remove;
									let observer = (this.ownerDocument || this).observer;

									if (this.nil && !this.ownerElement && this.parentNode) {
										//this.ownerDocument.disconnect(0);
										this.parentNode.setAttributeNode(this);
										//clonedParent = cloneNodePath(this.formerParentNode);
										remove = true;
									}
									let return_value = [this, node.selectNodes('self::*|ancestor::*').reverse(), node.ownerDocument].flat().some(el => el && el.selectNodes(key).includes(this));
									if (remove) {
										this.remove({ silent: true });
										////observer && observer.connect();
										//this.ownerDocument.connect()
									}

									return return_value;
								}
							} catch (e) {
								return false
							}
						}
					}
				})

				Object.defineProperty(Document.prototype, 'closest', {
					value: function (...args) {
						return null
					}
				})

				Object.defineProperty(DocumentFragment.prototype, 'closest', {
					value: function (...args) {
						return null
					}
				})

				Object.defineProperty(ProcessingInstruction.prototype, 'closest', {
					value: function (...args) {
						return null
					}
				})

				Object.defineProperty(ProcessingInstruction.prototype, 'document', {
					get: function () {
						return xover.sources[this.href]
					}
				})

				Object.defineProperty(ProcessingInstruction.prototype, 'documentElement', {
					get: function () {
						return this.document.documentElement
					}
				})

				Element.closest = Element.closest || Object.getOwnPropertyDescriptor(Element.prototype, 'closest');
				Object.defineProperty(Element.prototype, 'closest', {
					value: function (...args) {
						let node = this;
						let matched = null;
						while (!matched && args.length) {
							let selector = args.shift();
							try {
								matched = Element.closest && Element.closest.value.call(node, selector);
							} catch (e) {
								if (e.message.indexOf('not a valid selector') != -1) {
									node = node.parentNode || node.formerParentNode;
									try {
										if (selector && typeof (selector) === 'object' && selector.nodeType === Node.ELEMENT_NODE) {
											matched = selector.contains(this) ? selector : null;
										} else {
											matched = this.selectFirst(`ancestor::${selector}[1]`);
										}
									} catch (err) {
										return undefined;
									}
								}
							}
						}
						return matched
					}
				})

				Attr.closest = Attr.closest || Object.getOwnPropertyDescriptor(Attr.prototype, 'closest');
				Object.defineProperty(Attr.prototype, 'closest', {
					value: function (...args) {
						let node = this;
						try {
							return (Attr.closest || {}).value && Attr.closest.value.apply(node, args) || (Element.closest || {}).value && Element.closest.value.apply(node.parentNode, args);
						} catch (e) {
							if (e.message.indexOf('not a valid selector') != -1) {
								node = node.parentNode || node.formerParentNode;
								let key = args[0];
								try {
									let return_value = this.matches(key) || this.ownerElement && this.ownerElement.selectFirst(`ancestor-or-self::${key}[1]`);
									return return_value;
								} catch (err) {
									return undefined;
								}
							}
						}
					}
				})

				let oldValues = new Map()
				Attr.oldValue = Attr.oldValue || Object.getOwnPropertyDescriptor(Attr.prototype, 'oldValue');
				Object.defineProperty(Attr.prototype, 'oldValue', {
					get: function () {
						oldValues.set(this.parentNode, oldValues.get(this.parentNode) || {});
						return oldValues.get(this.parentNode)[`{${this.namespaceURI}}:${this.localName}`];
					}, set: function (value) {
						oldValues.set(this.parentNode, oldValues.get(this.parentNode) || {});
						oldValues.get(this.parentNode)[`{${this.namespaceURI}}:${this.localName}`] = value;
					}
				})

				Comment.closest = Comment.closest || Object.getOwnPropertyDescriptor(Comment.prototype, 'closest');
				Object.defineProperty(Comment.prototype, 'closest', {
					value: function (...args) {
						let node = this;
						try {
							//if (!(Comment.closest && node.parentNode instanceof HTMLElement)) {
							//    throw new DOMException('not a valid selector');
							//}
							return (Comment.closest || {}).value && Comment.closest.value.apply(node, args) || (Element.closest || {}).value && Element.closest.value.apply(node.parentNode, args);
						} catch (e) {
							if (e.message.indexOf('not a valid selector') != -1) {
								node = node.parentNode || node.formerParentNode;
								let key = args[0];
								try {
									let return_value = this.matches(key) || this.parentNode && this.parentNode.selectFirst(`ancestor-or-self::${key}[1]`);
									return return_value;
								} catch (err) {
									return undefined;
								}
							}
						}
					}
				})

				Text.closest = Text.closest || Object.getOwnPropertyDescriptor(Text.prototype, 'closest');
				Object.defineProperty(Text.prototype, 'closest', {
					value: function (...args) {
						let node = this;
						try {
							//if (!(Text.closest && node.parentNode instanceof HTMLElement)) {
							//    throw new DOMException('not a valid selector');
							//}
							return (Text.closest || {}).value && Text.closest.value.apply(node, args) || (Element.closest || {}).value && Element.closest.value.apply(node.parentNode, args);
						} catch (e) {
							if (e.message.indexOf('not a valid selector') != -1) {
								node = node.parentNode || node.formerParentNode;
								let key = args[0];
								try {
									let return_value = this.matches(key) || this.parentNode && this.parentNode.selectFirst(`ancestor-or-self::${key}[1]`);
									return return_value;
								} catch (err) {
									return undefined;
								}
							}
						}
					}
				})

				Event.stopPropagation = Event.stopPropagation || Object.getOwnPropertyDescriptor(Event.prototype, 'stopPropagation');
				Object.defineProperty(Event.prototype, 'stopPropagation', {
					value: function () {
						Object.defineProperty(this, 'propagationStopped', { value: true })
						Event.stopPropagation.value.call(this);
					}
				});

				Object.defineProperty(Node.prototype, 'dispatch', {
					value: function (event_name, ...args) {
						let options = args[0] && args[0].constructor === {}.constructor ? args[0] : {};
						let detail = {
							target: this,
							element: this.closest("*"),
							attribute: this instanceof Attr ? this : null,
							stopOnReturn: options.stopOnReturn !== undefined ? options.stopOnReturn : true
						};
						detail.args = args;
						if (existsFunction(event_name)) {
							let fn = eval(event_name);
							try {
								return fn.apply(this, ...args || [])
							} catch (e) {
								console.error(e)
								//continues
								//if (e.message.indexOf('Illegal invocation') != -1) {
								//	return fn.apply(window.document, args)
								//}
							}
						}
						let event = new xover.listener.Event(event_name, detail, this);
						window.dispatchEvent(event);
						return event.detail.returnValue;
					}
				})

				Object.defineProperty(Text.prototype, 'matches', {
					value: function (...args) {
						let node = this.parentNode;
						let xpath = args[0];
						try {
							let return_value = node && !![this, node.selectNodes('self::*|ancestor::*').reverse(), node.ownerDocument].flat().find(el => el && el.selectNodes(xpath).includes(this));
							return return_value;
						} catch (e) {
							return false;
						}
					}
				})

				Object.defineProperty(Comment.prototype, 'name', {
					get: function () {
						return this.nodeName;
					}
				})

				Object.defineProperty(Comment.prototype, 'matches', {
					value: function (...args) {
						return false;
					}
				})

				Object.defineProperty(ProcessingInstruction.prototype, 'matches', {
					value: function (...args) {
						return false;
					}
				})

				Node.prototype.getDifferences = function (document) {
					return xover.xml.getDifferences(this, document);
				}

				Window.$ = Window.$ || Window.prototype.$;
				Object.defineProperty(Window.prototype, '$', {
					enumerable: true,
					get: function () {
						const target = this;
						return new Proxy(() => { }, {
							// Handle function calls like $(xpath)
							apply(self, thisArg, args) {
								return new Structure(target.document.querySelector(...args));
							},

							// Handle property access like $.child1.child2
							get(self, prop) {
								return new Structure(target)[prop]
							}
						});
					}, set: function (input) {
						Object.defineProperty(this, '$', {
							value: input,
							writable: true,
							configurable: true,
							enumerable: true,
						});
					}
				});

				if (!Node.prototype.hasOwnProperty('$')) {
					Object.defineProperty(Node.prototype, '$', {
						enumerable: true,
						get: function () {
							const target = this;

							return new Proxy(() => { }, {
								// Handle function calls like $(xpath)
								apply(self, thisArg, args) {
									return target.selectSingleNode(...args);
								},

								// Handle property access like $.child1.child2
								get(self, prop) {
									return new Structure(target)[prop];
								}
							});
						}
					});
				}

				if (!Node.prototype.hasOwnProperty('$$')) {
					Object.defineProperty(Node.prototype, '$$', {
						enumerable: true,
						get: function () {
							return this.selectNodes;
						}
					});
				}

				if (!Node.prototype.hasOwnProperty('highlight')) {
					Object.defineProperty(Node.prototype, 'highlight', {
						value: function () {
							let node = this;
							if (node.nodeType !== 2) {
								[node instanceof HTMLElement && node || undefined, ...document.querySelectorAll(`#${node.getAttributeNS("http://panax.io/xover", "id")},[xo-source="${node.getAttributeNS("http://panax.io/xover", "id")}"]`)].filter(el => el).map(target => target.style.outline = '#f00 solid 2px');
							}
						},
						writable: false, enumerable: false, configurable: false
					});
				}

				if (!Node.prototype.hasOwnProperty('buildSelector')) {
					Object.defineProperty(Node.prototype, 'buildSelector', {
						enumerable: true,
						value: function (...args) {
							if (!(this.ownerDocument instanceof HTMLDocument)) {
								return null;
							}
							let config = {};
							if (args.length && args[args.length - 1].constructor === {}.constructor) {
								config = args.pop();
							}
							config.ignore = config.ignore || [];

							selector_method = this.method || 'fast'; /*fast || full*/
							let buildQuerySelector = function (target = this.ownerDocument, path = []) {
								if (!(this && this.parentNode)) {
									return path.filter(el => el).join(" > ");
								} else if (this.id) {
									path.unshift(`${this.localName}[id='${this.id}']`);
								} else if ((this.classList || []).length && !(selector_method == 'full')) {
									let classes = [...this.classList].filter(class_name => !(config.ignore.includes(`.${class_name}`) || class_name.match("[.]")));
									path.unshift(this.localName + (classes.length && '.' + classes.join(".") || ""));
								} else if (this.nodeName == '#text') {
									path.unshift(buildQuerySelector.call(this.parentNode, target, path.flat()));
								} else {
									path.unshift(this.localName || '*');
								}
								if (this instanceof Element && this.hasAttribute("xo-stylesheet")) {
									path[0] = path[0] + `[xo-stylesheet='${this.getAttribute("xo-stylesheet")}']`;
								}
								if (this instanceof Element && this.hasAttribute("xo-source")) {
									path[0] = path[0] + `[xo-source='${this.getAttribute("xo-source")}']`;
								}

								if (target.querySelector(path.filter(el => el).join(" > ")) === this) {
									return path.filter(el => el).join(" > ");
								} else if (this.parentNode && this.parentNode.querySelector(path.filter(el => el).join(" > "))) {
									let position = this.parentNode && [...this.parentNode.children].findIndex(el => el == this);
									if (position) {
										path[path.length - 1] = `${path[path.length - 1]}:nth-child(${position + 1})`;
									}
									path.unshift(buildQuerySelector.call(this.parentNode, target, []));
								} else {
									return path.filter(el => el).join(" > ");
								}
								return path.filter(el => el).flat().join(" > ");
							}
							return buildQuerySelector.apply(this, args);
						},
						writable: true, enumerable: false, configurable: true
					});
				}

				if (!Node.prototype.hasOwnProperty('selector')) {
					Object.defineProperty(Node.prototype, 'selector', {
						enumerable: true,
						get: function () {
							let selector_type = this.preferredSelectorType || this.event instanceof Event && 'full_path' || 'fast';
							let buildQuerySelector = function (target, path = []) {
								if (!(target && target.parentNode)) {
									return path.filter(el => el).join(" > ");
								} else if (target.id) {
									path.unshift(`${target.localName}[id='${target.id}']`);
								} else if ((target.classList || []).length && selector_type != 'full_path') {
									let classes = [...target.classList].filter(class_name => !["xo-working"].includes(class_name) && class_name.match(/^[a-zA-Z_][a-zA-Z0-9_\-]*$/));
									path.unshift(target.localName + (classes.length && '.' + classes.join(".") || ""));
								} else if (target.nodeName == '#text') {
									path.unshift(buildQuerySelector(target.parentNode, path.flat()));
								} else {
									path.unshift(target.localName || '*');
								}
								if (target.nodeType === Node.ELEMENT_NODE && target.hasAttribute("xo-stylesheet")) {
									path[0] = path[0] + `[xo-stylesheet='${target.getAttribute("xo-stylesheet")}']`;
								}
								if (target.nodeType === Node.ELEMENT_NODE && target.hasAttribute("xo-source")) {
									path[0] = path[0] + `[xo-source='${target.getAttribute("xo-source")}']`;
								}

								if (target.ownerDocument.querySelector(path.filter(el => el).join(" > ")) === target) {
									return path.filter(el => el).join(" > ");
								} else if (target.parentNode && target.parentNode.querySelector(path.filter(el => el).join(" > "))) {
									let position = target.parentNode && [...target.parentNode.children].findIndex(el => el == target);
									if (position) {
										path[path.length - 1] = `${path[path.length - 1]}:nth-child(${position + 1})`;
									}
									path.unshift(buildQuerySelector(target.parentNode, []));
								} else {
									return path.filter(el => el).join(" > ");
								}
								return path.filter(el => el).flat().join(" > ");
							}
							let buildXPath = function (target, path = []) {
								if (!(target && target.parentNode)) {
									return path.filter(el => el).join("/");
								} else {
									let nodeName = target.localName;
									let namespacePrefix = target.prefix || null;
									let namespaceURI = target.namespaceURI || null;

									if (namespacePrefix) {
										path.unshift(`${namespacePrefix}:${nodeName}`);
									} else if (namespaceURI) {
										path.unshift(`*[namespace-uri()='${namespaceURI}' and local-name()='${nodeName}']`);
									} else {
										path.unshift(nodeName);
									}
								}

								if (target.parentNode.selectFirst(path[0]) === target) {
									return buildXPath(target.parentNode, path);
								} else if (target.parentNode) {
									let position = [...target.parentNode.children].indexOf(target) + 1;
									path[0] = `*[${position}]`;
									path.unshift(buildXPath(target.parentNode, []));
								} else {
									return path.filter(el => el).join("/");
								}

								return path.filter(el => el).flat().join("/");
							}

							if (instanceOf.call(this, HTMLElement, SVGElement)) {
								return buildQuerySelector(this);
							} else {
								return buildXPath(this);
							}
						}

					});
				}

				XMLDocument.createProcessingInstruction = XMLDocument.createProcessingInstruction || XMLDocument.prototype.createProcessingInstruction;
				XMLDocument.prototype.createProcessingInstruction = function (target, data) {
					if (target) {
						let last_stylesheet = this.selectNodes("processing-instruction('xml-stylesheet')").pop();
						let definition = data.constructor === {}.constructor && xover.json.toAttributes(data) || data instanceof ProcessingInstruction && data.textContent || data
						let piNode = new xover.ProcessingInstruction(XMLDocument.createProcessingInstruction.call(this, 'xml-stylesheet', definition));
						return piNode;
					}
				}

				XMLDocument.prototype.consolidate = async function () {
					if (!this.firstElementChild) return this;
					let xsl = this;
					let imports = xsl.documentElement.selectNodes("xsl:import|xsl:include").reverse();
					let processed = {};
					let ns = xsl.documentElement.attributes.filterNS('http://www.w3.org/2000/xmlns/');
					if (xsl.href && ns.length) {
						for (const attr of ns.filter(attr => attr.name)) {
							xover.spaces["$"][attr.localName] = xover.spaces["$"][attr.localName] || {};
							xover.spaces["$"][attr.localName][xsl.href] = xover.spaces["$"][attr.localName][xsl.href] || {};
							xover.spaces["$"][attr.localName][xsl.href] = attr.value;
						}
						//xover.spaces["$"][xsl.href] = Object.fromEntries(ns.map(attr => [attr.value, attr.localName]));
					}
					while (imports.length) {
						for (let node of imports) {
							const output = xsl.single(`/*/xsl:output`);
							const named_params = xsl.selectNodes(`//xsl:stylesheet/xsl:param`).map(node => node.getAttribute("name"));
							const named_variables = xsl.selectNodes(`//xsl:stylesheet/xsl:variable`).map(node => node.getAttribute("name"));
							const named_templates = xsl.selectNodes(`//xsl:template[@name]`).map(node => node.getAttribute("name"));
							let href = node.getAttribute("href");
							let source = xover.sources[href];
							await source.ready;
							source = source.cloneNode(true);
							!output && source.selectNodes(`/*/xsl:output[@standalone="yes"]`).remove(); //xsl:output standalone only works in the main stylesheet
							const imported_outputs = source.selectNodes(`/*/xsl:output`);
							if (!output && imported_outputs.length) {
								imports[0].after(imported_outputs.shift());
							}
							imported_outputs.remove();
							if (xsl.selectSingleNode(`//comment()[contains(.,'ack:imported-from "${href}" ===')]`)) {
								node.remove();
							} else if (source && source.documentElement && source.documentElement.namespaceURI == 'http://www.w3.org/1999/XSL/Transform') {
								source.selectNodes(`//xsl:stylesheet/xsl:param`).filter(node => named_params.includes(node.getAttribute("name"))).remove();
								source.selectNodes(`//xsl:stylesheet/xsl:variable`).filter(node => named_variables.includes(node.getAttribute("name"))).remove();
								source.selectNodes(`//xsl:template[@name]`).filter(node => named_templates.includes(node.getAttribute("name"))).remove();
								//xsltProcessor.importStylesheet(source);
								let fragment = document.createDocumentFragment();
								fragment.append(xsl.createComment(`ack:imported-from "${href}" ===>>>>>>>>>>>>>>> `));

								for (let attr of [...source.children, ...source.querySelectorAll("*")].reduce((attrs, el) => { return attrs.concat(...el.attributes) }, []).filter(attr => attr.prefix && attr.namespaceURI === "http://www.w3.org/2000/xmlns/")) {
									let [prefix, namespace] = [attr.localName, attr.value];
									if (!(xsl.documentElement.attributes[`xmlns:${prefix}`] instanceof Attr)) {
										xsl.documentElement.setAttributeNS("http://www.w3.org/2000/xmlns/", `xmlns:${prefix}`, namespace)
									} else if (xsl.documentElement.attributes[`xmlns:${prefix}`].value != attr.value) {
										console.warn(`Prefix ${attr.localName} was redefined from "${node.parentNode.getAttributeNS("http://www.w3.org/2000/xmlns/", attr.localName)}" at file "${xsl.href}" to "${attr.value}" at file "${href}" `)
									}
								}
								fragment.append(...source.documentElement.childNodes);
								fragment.append(xsl.createComment(` <<<<<<<<<<<<<<<=== ack:imported-from "${href}" === `));

								Element.replaceChild.apply(node.parentNode, [fragment, node]); //node.replace(fragment);
								xsl.documentElement.selectNodes(`xsl:import[@href="${href}"]|xsl:include[@href="${href}"]`).remove(); //Si en algún caso hay más de un nodo con el mismo href, quitamos los que quedaron (sino es posible que no se quite)
							} else {
								return Promise.reject(`Import "${href}" not available or invalid.`);
							}
							processed[href] = true;
						}
						//                let xsltProcessor = new XSLTProcessor();
						//                xsltProcessor.importStylesheet(xover.xml.createDocument(`
						//    <xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
						//        <xsl:output method="xml" indent="no" omit-xml-declaration="yes"/>
						//        <xsl:key name="node_by_name" use="concat(name(),'::',@name)" match="/*/xsl:param"/>
						//        <xsl:key name="node_by_name" use="concat(name(),'::',@name)" match="/*/xsl:variable"/>
						//        <xsl:key name="node_by_name" use="concat(name(),'::',@name)" match="/*/xsl:template[@name]"/>
						//        <xsl:key name="node_by_name" use="concat(name(),'::',@href)" match="/*/xsl:include"/>
						//        <xsl:key name="node_by_name" use="concat(name(),'::',@href)" match="/*/xsl:import"/>
						//        <xsl:key name="node_by_name" use="concat(name(),'::')" match="/*/xsl:output"/>
						//        <xsl:template match="@* | * | text() | processing-instruction() | comment()" priority="-1">
						//            <xsl:if test="count(key('node_by_name',concat(name(),'::',@name,@href))[last()]|.)&lt;=1">
						//                <xsl:copy-of select="."/>
						//            </xsl:if>
						//        </xsl:template>
						//        <xsl:template match="/*">                                
						//        <xsl:copy>
						//            <xsl:copy-of select="@*"/>
						//            <xsl:apply-templates/>
						//        </xsl:copy>
						//        </xsl:template>
						//    </xsl:stylesheet>
						//`), 'text/xml');
						//                xsl = xsltProcessor.transformToDocument(xsl);
						xsl.source = this.source;
						xsl.store = this.store;
						//xsl.href = this.href;
						xsl.url = this.url;
						imports = xsl.documentElement.selectNodes("xsl:import|xsl:include").filter(node => {
							return !(processed[node.getAttribute("href")]) || xsl.selectSingleNode(`//comment()[contains(.,'ack:imported-from "${node.getAttribute("href")}" ===')]`);
						});
					}
					for (let el of xsl.selectNodes(`//xsl:template//@xo:use-attribute-sets`)) {
						let attribute_sets = el.value.split(/\s+/g);
						let attributes = attribute_sets.reduce((attrs, key) => {
							let imported_attributes = el.selectNodes(`//xsl:attribute-set[@name="${key}"]/*`).map(el => el.cloneNode(true));
							if (imported_attributes.length) {
								attrs.push(el.ownerDocument.createComment(`ack:attribute-set ${key}`));
								attrs.push(...imported_attributes);
								attrs.push(xsl.createComment(`ack:importing-attribute-sets-begins`));
							}
							return attrs;
						}, []);
						attributes = attributes.concat(xsl.createComment(`ack:importing-attribute-sets-end`))
						el.parentNode.prepend(...attributes)
						//el.remove();
					}
					return xsl;
				}

				XMLDocument.prototype.toClipboard = async function () {
					let source = this;
					let sourceContent = source.toString();
					if (navigator.clipboard) {
						try {
							return Promise.resolve(await navigator.clipboard.writeText(sourceContent));
						} catch (e) {
							return Promise.reject(e)
						}
					} else {
						await xover.delay(200);
						let textarea = (document.createElement('textarea'));
						textarea.setAttribute("readonly", "");
						textarea.style.position = "absolute";
						textarea.style.left = "-9999px";
						textarea.value = sourceContent;
						document.body.appendChild(textarea);
						textarea.select();
						document.execCommand('copy');
						await xover.delay(5000);
						textarea.remove();
					}
				}

				XMLDocument.prototype.findById = function (xo_id) {
					return this.selectSingleNode('//*[@xo:id="' + xo_id + '"]')
				}

				Object.defineProperty(Document.prototype, `fetch`, {
					get: function () {
						const self = this;
						const document = this;
						const source = document.source;
						return async function (...args) {
							if (!source) {
								return Promise.reject("Document is not associated to a Source and can't be fetched");
							}

							try {
								let response = await source.fetch.apply(self, args);
								response && (document.url = response.url);
								return Promise.resolve(document);
							} catch (e) {
								return Promise.reject(e);
							}
						};
					}
				});

				if (!Document.prototype.hasOwnProperty('fetching')) {
					Object.defineProperty(Document.prototype, 'fetching', {
						get: function () {
							return (this.request || {}).fetching;
						}
					})
				}

				//XMLDocument.prototype.initialize = async function () {
				//    if (this instanceof XMLDocument) {
				//        xover.manifest.getSettings(this, 'stylesheets').reverse().forEach(stylesheet => this.addStylesheet(stylesheet));
				//    }
				//    this.stylesheets.filter(stylesheet => stylesheet.role == 'init' && !this.selectSingleNode(`comment()[.="Initialized by ${stylesheet.href}"]`)).forEach(async stylesheet => {
				//        let _document_stylesheet = stylesheet.document;
				//        _document_stylesheet = await _document_stylesheet.fetch()
				//        if (_document_stylesheet) {
				//            _document_stylesheet.append(this.createComment('Initialized by ' + stylesheet.href));
				//        }

				//        let new_document = this.transform(_document_stylesheet);
				//        if ((((new_document.documentElement || {}).namespaceURI || '').indexOf("http://www.w3.org") == -1)) {
				//            this.document.replaceBy(new_document);
				//        } else {
				//            //delete stylesheet["role"];
				//            //__document.addStylesheet(stylesheet);
				//            console.warn("Initial transformation shouldn't yield a html or any other document from the w3 standard.");
				//        }
				//    });
				//}

				XMLDocument.prototype.reload = function () {
					//this.observe();
					return this.fetch()
					//[...top.document.querySelectorAll(`[xo-stylesheet="${this.href}"]`)].filter(el => el.store === store).forEach((el) => el.render())
				}

				if (!XMLDocument.prototype.hasOwnProperty('type')) {
					Object.defineProperty(XMLDocument.prototype, 'type', {
						get: function () {
							let self = this;
							return (Object.entries(xover.spaces).find(([key, namespace]) => self.documentElement && namespace == self.documentElement.namespaceURI) || [])[0] || (this.documentElement || {}).prefix || "xml";
						}
					})
				}

				XMLDocument.prototype.getNamespaces = function () {
					return this.documentElement && this.documentElement.getNamespaces() || {};
				}

				HTMLDocument.prototype.getNamespaces = function () {
					return this.documentElement && this.documentElement.getNamespaces() || {};
				}

				Object.defineProperty(XMLDocument.prototype, 'stylesheets',
					{
						get: function () {
							let self = this;
							let stylesheets_nodes = this.selectNodes("processing-instruction('xml-stylesheet')");
							Object.defineProperty(stylesheets_nodes, 'getDocuments', {
								value: function () {
									let docs = []
									for (let stylesheet of this) {
										docs.push(stylesheet.document);
									}
									return docs;
								},
								writable: false, enumerable: false, configurable: false
							});

							Object.defineProperty(stylesheets_nodes, 'toJSON', {
								value: function () {
									let json = []
									for (let stylesheet of this) {
										json[stylesheet.href] = stylesheet
									}
									return json;
								},
								writable: false, enumerable: false, configurable: false
							});

							Object.defineProperty(stylesheets_nodes, 'add', {
								value: function (...stylesheets) {
									for (let stylesheet of stylesheets.flat()) {
										self.addStylesheet(stylesheet)
									}
									return;
								},
								writable: false, enumerable: false, configurable: false
							});

							return new Proxy(stylesheets_nodes, {
								get: function (target, prop) { //para búsquedas por href
									if (prop in target) {
										return target[prop];
									}
									return target.find(stylesheet => stylesheet.href == prop);
								}
							})
							return stylesheets_nodes
						}
					}
				);

				Object.defineProperty(Node.prototype, 'getStylesheets', {
					value: function (predicate) {
						let document = (this.document || this.ownerDocument || this);
						if (this instanceof xover.Store) {
							document.store = this
						}
						if (predicate && predicate.constructor === {}.constructor) {
							predicate = Object.entries(predicate).reduce((result, [key, value]) => { result += `[contains(.,'${key}="${value}"')]`; return result }, '')
						} else {
							predicate = (predicate ? `[${predicate}]` : '');
						}
						stylesheets_nodes = document.selectNodes("//processing-instruction('xml-stylesheet')" + predicate);
						//_stylesheets = [];
						//for (let s = 0; s < stylesheets_nodes.length; ++s) {
						//    let stylesheet = xover.json.fromAttributes(stylesheets_nodes[s].textContent);
						//    Object.defineProperty(stylesheet, 'ownerDocument', {
						//        value: document
						//    });
						//    Object.defineProperty(stylesheet, 'document', {
						//        get: function () {
						//            return ((this.ownerDocument.store || {}).sources || {})[this.href] || xover.sources[this.href]
						//        }
						//    });

						//    _stylesheets.push(stylesheet);
						//}
						//Object.defineProperty(_stylesheets, 'ownerDocument', {
						//    get: function () {
						//        return document;
						//    }
						//});
						//Object.defineProperty(_stylesheets, 'remove', {
						//    value: function () {
						//        for (let stylesheet of this) {
						//            let target = this.ownerDocument.getStylesheet({ href: stylesheet.href });
						//            if (target) target.remove();
						//        }
						//        //xover.dom.refresh();
						//    },
						//    writable: false, enumerable: false, configurable: false
						//});
						Object.defineProperty(stylesheets_nodes, 'getDocuments', {
							value: function () {
								let docs = []
								for (let stylesheet of this) {
									docs.push(this.document);
									//docs.push(this.ownerDocument.store.sources[stylesheet.href] || xover.sources[stylesheet.href])
								}
								return Promise.all(docs);
							},
							writable: false, enumerable: false, configurable: false
						});
						return stylesheets_nodes;
					}
				})

				XMLDocument.prototype.getStylesheet = function (predicate) {
					let document = (this.document || this);

					if (predicate && predicate.constructor === {}.constructor) {
						predicate = Object.entries(predicate).reduce((result, [key, value]) => { result += `[contains(.,'${key}="${value}"')]`; return result }, '')
					} else {
						predicate = (predicate ? `[contains(.,'href="${predicate}"')]` : '');
					}
					return document.selectSingleNode(`//processing-instruction('xml-stylesheet')${predicate}`);
				}

				XMLDocument.prototype.addStylesheet = function (definition, target) {
					let store = this.store;
					let style_definition;
					let document = (this.document || this);
					if (definition.constructor === {}.constructor) {
						definition = { type: 'text/xsl', ...definition };
						style_definition = xover.json.toAttributes(definition);
					} else if (!(definition instanceof ProcessingInstruction)) {
						style_definition = definition
					}
					let stylesheet = this.getStylesheet(definition.href);
					if (!stylesheet) {
						stylesheet = definition instanceof ProcessingInstruction ? definition : document.createProcessingInstruction('xml-stylesheet', style_definition);
						//if (store) {
						//    store.render();
						//}
						let beforeEvent = new xover.listener.Event('beforeAddStylesheet', { stylesheet: stylesheet }, this);
						window.dispatchEvent(beforeEvent);
						if (beforeEvent.cancelBubble || beforeEvent.defaultPrevented) return;
						document.insertBefore(stylesheet, target || document.selectSingleNode(`(processing-instruction('xml-stylesheet')${definition.role == 'init' ? '' : definition.role == 'binding' ? `[not(contains(.,'role="init"') or contains(.,'role="binding"'))]` : '[1=0]'} | *[1])[1]`));
					}
					return stylesheet; //.document.documentElement && document || stylesheet.document.fetch();
				}

				XMLDocument.prototype.removeStylesheet = function (definition_or_stylesheet) {
					let style_definition, pi;
					let document = this;
					if (definition_or_stylesheet instanceof ProcessingInstruction) {
						pi = definition_or_stylesheet;
					}
					else if (definition_or_stylesheet.constructor === {}.constructor) {
						pi = this.getStylesheet(definition_or_stylesheet.href);
					} else {
						throw (new Error("Not a valid stylesheet"));
					}
					this.selectNodes(`processing-instruction('xml-stylesheet')`).forEach(node => node.isEqualNode(pi) && el.remove());
				}

				xover.disablePolyfill = xover.disablePolyfill || {};
				Node.toString = Node.hasOwnProperty("toString") ? Node.toString : Node.prototype.toString;
				const xml_serializer = new XMLSerializer();
				Node.prototype.toString = function () {
					let suspicious = false;
					try {
						if (typeof Error !== 'undefined' && typeof Error.captureStackTrace === 'function') {
							const err = new Error();
							Error.captureStackTrace(err, Node.prototype.toString);
							suspicious = /hasOwnProperty|Object\.hasOwn/i.test(err.stack || '');
						}
					} catch {
						suspicious = false;
					}
					if (xover.disablePolyfill.hasOwnProperty("toString") || suspicious) {
						return Node.toString.call(this);
					}
					switch (this.nodeType) {
						case Node.TEXT_NODE:
						case Node.COMMENT_NODE:
							return this.nodeValue;
						case Node.ATTRIBUTE_NODE:
							return this.value;
						case Node.DOCUMENT_TYPE_NODE:
							return `<!DOCTYPE ${this.name}>`;
						case Node.PROCESSING_INSTRUCTION_NODE:
							return `<?${this.target} ${this.data}?>`;
					}
					return xml_serializer.serializeToString(this);
				}

				Node.prototype.stringify = function () {
					return xml_serializer.serializeToString(this);
				}

				Node.prototype.isMatchingNode = function (comparedNode) {
					return this.isEqualNode(comparedNode);
				}

				Element.prototype.isMatchingNode = function (comparedNode) {
					if (!((comparedNode || {}).nodeType && this.id === comparedNode.id && this.getAttribute("xo-stylesheet") === comparedNode.getAttribute("xo-stylesheet"))) return false;
					let matches = Node.prototype.isMatchingNode.call(this, comparedNode);
					matches = matches || comparedNode.nodeType === Node.ELEMENT_NODE && (this.previousSibling || {}).nodeType === Node.COMMENT_NODE && this.previousSibling.data.indexOf("ack:id") != -1 && this.previousSibling.isEqualNode(comparedNode.previousSibling);
					return matches;
				}

				Node.prototype.isEquivalentNode = function (comparedNode) {
					return this.id == (comparedNode.id || this.id)
						&& this.nodeType === comparedNode.nodeType
						&& this.nodeName === comparedNode.nodeName
						&& this.prefix === comparedNode.prefix;
				}

				Element.prototype.isEquivalentNode = function (comparedNode) {
					if (!(this.nodeType === (comparedNode || {}).nodeType)) return false;
					if (comparedNode.nodeName.toLowerCase() === "body" && comparedNode.namespaceURI === xover.spaces["html"]) return true;
					if (this.nodeType === (comparedNode || {}).nodeType && this.id && this.id === comparedNode.id) return true;
					if (!(
						(this.getAttribute("name") || comparedNode.getAttribute("name")) == (comparedNode.getAttribute("name") || this.getAttribute("name"))/*
                        && `${this.getAttributeNode("xo-stylesheet") || comparedNode.getAttributeNode("xo-stylesheet")}` == `${comparedNode.getAttributeNode("xo-stylesheet") || this.getAttributeNode("xo-stylesheet")}`*/
					)) return false;
					let matches = this.cloneNode().isEqualNode(comparedNode.cloneNode());

					matches = matches || /*this.getAttribute("xo-xsl-source") === comparedNode.getAttribute("xo-xsl-source")
                        && */((
							(this.constructor || {}).name !== 'HTMLElement' && this.constructor === comparedNode.constructor
							|| this.nodeName.toLowerCase() == comparedNode.nodeName.toLowerCase())/*
                        && (xover.sources[this.getAttribute("xo-source") || ''] || xover.sources[comparedNode.getAttribute("xo-source") || '']) === (xover.sources[comparedNode.getAttribute("xo-source") || ''] || xover.sources[this.getAttribute("xo-source") || ''])*/
							|| instanceOf.call(this, CustomElement) && instanceOf.call(comparedNode, HTMLTemplateElement)
							//|| this.hasAttribute("xo-stylesheet") && this.getAttribute("xo-stylesheet") === comparedNode.getAttribute("xo-stylesheet")
						) || false
					return matches;
				}

				Attr.isEqualNode = Attr.isEqualNode || Attr.prototype.isEqualNode;
				Attr.prototype.isEqualNode = function (other) {
					const nativeEqual = Attr.isEqualNode.call(this, other);
					if (nativeEqual) return true;

					if (!["style", "class"].includes(this.name)) {
						return false;
					}
					if (!(other instanceof Attr) || other.name !== this.name) {
						return false;
					}

					if (this.name === 'style') {
						const normalizeStyle = cssText => {
							const d = document.createElement('div');
							d.style.cssText = cssText;
							return Array.from(d.style)
								.map(prop => `${prop}:${d.style.getPropertyValue(prop).trim()}`)
								.sort()
								.join(';');
						};
						return normalizeStyle(this.value) === normalizeStyle(other.value);
					}

					if (this.name === 'class') {
						const normalizeClass = classText =>
							Array.from(new Set((classText || '')
								.trim()
								.split(/\s+/)
								.filter(Boolean)))
								.sort()
								.join(' ');
						return normalizeClass(this.value) === normalizeClass(other.value);
					}
					return false;
				};

				Node.prototype.querySelectorInclusive = function (selector) {
					if (this.matches(selector)) return this;
					return this.querySelector(selector);
				}

				Node.prototype.querySelectorAllInclusive = function (selector) {
					const list = Array.from(this.querySelectorAll(selector));
					if (this.matches(selector)) list.unshift(this);
					return list;
				}

				Attr.prototype.querySelectorInclusive = function (selector) {
					return null;
				}

				Attr.prototype.querySelectorAllInclusive = function (selector) {
					return [];
				}

				HTMLElement.prototype.toString = function (...args) { /*added to support some current logic applied to some HTMLElements like bootstrap logic where they expect test if (node.toString() !== '[object Window]'); TODO: remove this logic to standarize toString behavior accross all object types (number, bool, string, etc)*/
					return Node.toString.apply(this, args)
				}

				HTMLElement.prototype.encapsulate = function () {
					const mode = this.getAttributeNode('shadowrootmode') || "open";
					const target = this;
					const childNodes = this.childNodes;
					const shadowRoot = target.shadowRoot || target.attachShadow({ mode });
					this.initialChildNodes = [...childNodes];
					shadowRoot.replaceChildren(...childNodes);
					return shadowRoot;
				}

				HTMLTemplateElement.prototype.encapsulate = function () {
					const mode = this.getAttributeNode('shadowrootmode') || "open";
					const target = this.parentNode;
					const childNodes = this.content.childNodes;
					const shadowRoot = target.shadowRoot || target.attachShadow({ mode });
					this.initialChildNodes = [...childNodes];
					shadowRoot.replaceChildren(...childNodes);
					this.remove();
					return shadowRoot;
				}

				HTMLElement.prototype.adoptStylesheets = async function (...sources) {
					const target = this;
					const stylesheets = [];
					this.adoptedStyleSheets = this.adoptedStyleSheets || new CSSStyleSheet();
					const parent_stylesheets = [...this.ownerDocument.querySelectorAll(`link[rel="stylesheet"]`)].map(el => xover.URL(el.href));
					!sources.length && target.shadowRoot/*(target.getAttribute("shadowrootmode") || 'open') == 'open'*/ && sources.push('*');
					for (const source of sources) {
						let href = source.nodeType == Node.ELEMENT_NODE ? source.getAttribute("adopt") : source || {};
						if (href == '*') {
							stylesheets.push(...parent_stylesheets.map(stylesheet => stylesheet.href));
						} else if (typeof (href) === 'string') {
							stylesheets.push(parent_stylesheets.find(url => url.href.indexOf(href) != -1) || href)
						} else if (href.nodeType == Node.ELEMENT_NODE) {
							stylesheets.push(href.getAttribute("href"))
						} else {
							stylesheets.push(`${href}`)
						}
					}
					let combinedCSS = '';
					for (const stylesheet of stylesheets.flat()) {
						try {
							const response = xover.sources[stylesheet];
							response.settings["mode"] = 'no-cors'
							await response.ready;
							const css = response.firstChild && response.firstChild.nodeType === Node.COMMENT_NODE ? '' : response.firstChild.textContent + '\\n';
							combinedCSS += css;
						} catch (response) {
							if (!(instanceOf.call(response, Response) && !response.ok)) {
								console.error('Error loading stylesheet:', stylesheet.href || stylesheet, response);
							}
						}
					}
					if (combinedCSS) {
						this.adoptedStyleSheets.replaceSync(combinedCSS);
					}
				}

				if (!Node.prototype.hasOwnProperty('xml')) {
					Object.defineProperty(Node.prototype, 'xml', {
						get: function () {
							return this.toString();
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('queryChildrenAll')) {
					Object.defineProperty(Node.prototype, 'queryChildrenAll', {
						value: function (selector) {
							return [...this.children].filter((child) => child.matches(selector))
						},
						writable: false, enumerable: false, configurable: false
					});
				}

				if (!Node.prototype.hasOwnProperty('queryChildren')) {
					Object.defineProperty(Node.prototype, 'queryChildren', {
						value: function (selector) {
							return [...this.children || []].find((child) => child.matches(selector))
						},
						writable: false, enumerable: false, configurable: false
					});
				}

				HTMLTableCellElement.scope = HTMLTableCellElement.scope || Object.getOwnPropertyDescriptor(HTMLTableCellElement.prototype, 'scope')
				let scope_handler = {
					get: function () {
						try {
							let original_PropertyDescriptor = this instanceof HTMLTableCellElement && HTMLTableCellElement.scope || {};
							let self = this;
							let context = self.closest(`[xo-store],[xo-source],[xo-scope],[xo-stylesheet]`) || self.section || self;
							let scope_attr = context && context.getAttributeNode && context.getAttributeNode("xo-scope");
							let scope_owner = scope_attr || context && context.getAttributeNode && (
								context.getAttributeNode("xo-store") || context.getAttributeNode("xo-source"));
							let bound_scope = scope_owner && Object.prototype.hasOwnProperty.call(scope_owner, "scope") ? scope_owner.scope : undefined;
							let scope = bound_scope !== undefined ? bound_scope : (() => {
								if (scope_attr) {
									let value = xover.references.expand(scope_attr.value || "");
									let collection = value.indexOf("set:") == 0;
									let selector = collection ? value.substring(4).trim() : value;
									let source = scope_attr.source;
									let resolve_scope = source => {
										source = source && source.document || source;
										let node = collection ? xover.references.findAll.call(source, selector) : xover.references.find.call(source, selector);
										let resolved = node || (!selector ? source : null) || source;
										if (resolved) {
											Object.defineProperty(scope_attr, 'scope', { value: resolved, configurable: true, writable: true, enumerable: false });
										}
										return resolved;
									}
									return source && source.ready && !source.firstChild ? source.ready.then(resolve_scope) : resolve_scope(source);
								}
								let resolved = context && (context.contextNode || context.store || context.source) || self.parentNode && self.parentNode.scope || xover.sources.active || xover.sources.seed || original_PropertyDescriptor.get && original_PropertyDescriptor.get.apply(this, arguments) || null;
								return resolved;
							})();

							let resolve_slot = scope => {
								let slot = self.closest('[xo-slot]') || self.closest('[slot]') || self.closest('input[name],textarea[name],select[name]');
                                // Empty slots on value editors explicitly disable value binding. XSLT also
                                // generates empty slots on containers and action buttons; those still need
                                // their XML context for scope.dispatch() and must not become unbound editors.
                                if (slot && slot.getAttributeNode && slot.getAttributeNode('xo-slot')?.value === '') {
                                    if (slot.matches('input,textarea,select,[contenteditable]')) {
                                        this.scopeNode = this.ownerDocument.createComment('ack:no-slot');
                                        return this.scopeNode;
                                    }
                                    slot = null;
                                }
								if (slot && context && context.contains && context.contains(slot)) {
									slot = slot.ownerElement && slot || slot.getAttributeNode("xo-slot") || slot.attributes && slot.attributes["name"] || '';
								} else {
									slot = '';
								}
								if (!slot && this.nodeType === Node.TEXT_NODE) slot = 'text()';

								if (scope && slot) {
									// An explicitly empty slot leaves native controls unbound.
									// Do not fall back to the Attr object when its value is empty.
									slot = typeof slot === 'string' ? slot : slot.value;
									if (typeof slot !== 'string' || !slot) {
										this.scopeNode = this.ownerDocument.createComment('ack:no-slot');
										return this.scopeNode;
									}
									let apply_slot = scope => {
										scope = scope && scope.document || scope;
										if (!scope || !scope.nodeType) return null;
										if (slot === 'text()') return [...scope.childNodes].filter(el => el.nodeType === Node.TEXT_NODE).pop() || (scope.ownerDocument || scope).createTextNode(null);
										if (slot.indexOf('::') != -1) return scope.selectFirst(slot);
										return (scope.attributes || {})[slot] || scope.createAttribute(slot, null);
									}
									this.scopeNode = Array.isArray(scope) ? new NodeSet(...scope.map(apply_slot).filter(Boolean)) : apply_slot(scope);
									return this.scopeNode || this.ownerDocument.createComment("ack:no-scope");
								}

								this.scopeNode = scope && scope.document || scope;
								return this.scopeNode || (this.ownerDocument || this).createComment("ack:no-scope");
							}
							return scope && typeof (scope.then) == 'function' ? scope.then(resolve_slot) : resolve_slot(scope);
						} catch (e) {
							throw e
						}
					}
				}
				const legacy_source_handler = {
					get: function () {
						//let section = this.section || this;
						//if (!(section instanceof HTMLElement && (this.hasAttribute("xo-stylesheet")))) return null;
						let node = this.hasOwnProperty("source") && this.source || this.nodeType === Node.ATTRIBUTE_NODE && ["xo-store", "xo-source", "xo-scope", "xo-stylesheet"].includes(this.nodeName) && xover.references.source.call(this) || xover.references.closestSection(this) || this.host || this.ownerDocument || this;
						if (node.nodeType === Node.ELEMENT_NODE) {
							if (node.hasAttribute("xo-store")) {
								return xover.references.source.call(node.getAttributeNode("xo-store"));
							}
							let xo_source = node.getAttribute("xo-source")
							if (xo_source == 'inherit') {
								return (node.parentNode /*|| source.context_source*/ || {}).source || xover.stores.seed;
							} else if (!node.hasAttribute("xo-source")) {
								return this;
							} else if (xo_source[0].indexOf('#') != -1 && node.hasAttribute("xo-slot")) {
								return this.parentNode.source
							} else if (xo_source !== 'active') {
								let scope = /*xover.sources.has(this) && xover.sources.get(this) || */this.hasOwnProperty("scope") && this.scope || null;
								if (scope) return scope.source || scope;
							}
						}
						if (node.nodeType === Node.DOCUMENT_NODE && !(this.nodeType === Node.ATTRIBUTE_NODE && ["xo-store", "xo-source", "xo-scope", "xo-stylesheet"].includes(this.nodeName))) {
							return node.source//Object.entries(xover.stores).filter(([key, store]) => store.document === node).map(([key, store]) => store)[0]//xover.stores.seed;
						} else if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE || !node.hasAttribute("is") && instanceOf.call(node, CustomElement)) {
							return node
						} else if (node.nodeType !== Node.ELEMENT_NODE) {
							return node;
						}
						let source_attr = node.getAttributeNode("xo-source");
						let source = source_attr && source_attr.value;
						if (!source) return new Comment("ack:empty");
						if (source && source.indexOf("{$") != -1) {
							source = source.replace(/\{\$(state|session):([^\}]*)\}/g, (match, prefix, name) => xover[prefix][name] || match)
						}
						let store = node.hasAttribute("xo-stylesheet") ? xover.sources[source].source : xover.references.source.call(source_attr);
						return store;
					}, set: function (value) {
						if (value == null) {
							return delete this.source
						}
						Object.defineProperty(this, 'source', {
							value: value,
							writable: true,
							configurable: true,
							enumerable: true
						});
					}
				}
				const modern_source_handler = {
					get: function () {
						if (this.hasOwnProperty("source")) return this.source;
						if (this.nodeType === Node.ATTRIBUTE_NODE && ["xo-source", "xo-stylesheet"].includes(this.nodeName)) {
							return xover.references.cached.call(this, "source", this.value, () => {
								return xover.references.source.call(this) || new Comment("ack:empty");
							});
						}
						let generated_source = xover.references.cached.call(this, "generated_source", "source", () => xover.references.generatedSource.call(this));
						if (generated_source) return generated_source;

						let node = this.closest && xover.references.closestSection(this) || this.host || this.ownerDocument || this;
						if (instanceOf.call(node, Document) && !(this.nodeType === Node.ATTRIBUTE_NODE && ["xo-store", "xo-source", "xo-scope", "xo-stylesheet"].includes(this.nodeName))) {
							return node.source;
						} else if (instanceOf.call(node, DocumentFragment)) {
							return node;
						} else if (!instanceOf.call(node, Element)) {
							return node;
						}

						let source = node.getAttribute("xo-source");
						if (source && node.hasAttribute("xo-stylesheet")) {
							return xover.references.cached.call(node, "source", source, () => {
								return xover.references.source.call(node.getAttributeNode("xo-source")) || new Comment("ack:empty");
							});
						}
						if (source) {
							return xover.references.cached.call(node, "source", source, () => {
								return xover.references.source.call(node.getAttributeNode("xo-source")) || new Comment("ack:empty");
							});
						}

						let stylesheet = node.getAttribute("xo-stylesheet");
						if (stylesheet) {
							return xover.references.cached.call(node, "stylesheet_source", stylesheet, () => {
								return xover.sources[node.getAttributeNode("xo-stylesheet")] || new Comment("ack:empty");
							});
						}

						return this;
					}, set: legacy_source_handler.set
				}

				const source_handler = xover.mode === "modern" ? modern_source_handler : legacy_source_handler;
				const attr_source_handler = {
					get: function () {
						let attr = this;
						let owner = attr.ownerElement || attr.parentNode;
						let source = attr.name == "xo-scope" ? owner && owner.store : xover.references.source.call(attr);
						if (source) {
							Object.defineProperty(attr, "source", {
								value: source,
								configurable: true,
								enumerable: true
							});
						}
						return source;
					},
					set: legacy_source_handler.set
				}
				const stamp_handler = {
					get: function () {
						return xover.references.stamp.call(this);
					}
				}
				const signature_handler = {
					get: function () {
						return xover.references.signature.call(this);
					}
				}
				xover.modeHandlers = xover.modeHandlers || {};
				xover.modeHandlers.source = { legacy: legacy_source_handler, modern: modern_source_handler };
				xover.modeHandlers.attrSource = { legacy: attr_source_handler, modern: attr_source_handler };
				xover.modeHandlers.stamp = { legacy: stamp_handler, modern: stamp_handler };
				xover.modeHandlers.signature = { legacy: signature_handler, modern: signature_handler };
				xover.applyModeHandlers = function () {
					let source_handler = xover.modeHandlers.source[xover.mode] || xover.modeHandlers.source.legacy;
					let attr_source_handler = xover.modeHandlers.attrSource[xover.mode] || xover.modeHandlers.attrSource.legacy;
					let stamp_handler = xover.modeHandlers.stamp[xover.mode] || xover.modeHandlers.stamp.legacy;
					let signature_handler = xover.modeHandlers.signature[xover.mode] || xover.modeHandlers.signature.legacy;
					for (let prototype of [Node.prototype, HTMLTableCellElement.prototype]) {
						let descriptor = Object.getOwnPropertyDescriptor(prototype, 'scope');
						if (!descriptor || descriptor.configurable) {
							Object.defineProperty(prototype, 'scope', { ...scope_handler, configurable: true });
						}
					}
					for (let prototype of [Node.prototype]) {
						let descriptor = Object.getOwnPropertyDescriptor(prototype, 'stamp');
						if (!descriptor || descriptor.configurable) {
							Object.defineProperty(prototype, 'stamp', { ...stamp_handler, configurable: true });
						}
					}
					for (let prototype of [Node.prototype]) {
						let descriptor = Object.getOwnPropertyDescriptor(prototype, 'signature');
						if (!descriptor || descriptor.configurable) {
							Object.defineProperty(prototype, 'signature', { ...signature_handler, configurable: true });
						}
					}
					for (let prototype of [Text.prototype, Attr.prototype, Element.prototype, Comment.prototype, ProcessingInstruction.prototype]) {
						let descriptor = Object.getOwnPropertyDescriptor(prototype, 'source');
						if (!descriptor || descriptor.configurable) {
							Object.defineProperty(prototype, 'source', { ...source_handler, configurable: true });
						}
					}
					let attr_source_descriptor = Object.getOwnPropertyDescriptor(Attr.prototype, 'source');
					if (!attr_source_descriptor || attr_source_descriptor.configurable) {
						Object.defineProperty(Attr.prototype, 'source', { ...attr_source_handler, configurable: true });
					}
				}
				xover.applyModeHandlers();

				if (!Text.prototype.hasOwnProperty('source')) {
					Object.defineProperty(Text.prototype, 'source', source_handler);
				}
				if (!Attr.prototype.hasOwnProperty('source')) {
					Object.defineProperty(Attr.prototype, 'source', source_handler);
				}
				if (!Element.prototype.hasOwnProperty('source')) {
					Object.defineProperty(Element.prototype, 'source', source_handler);
				}
				if (!Comment.prototype.hasOwnProperty('source')) {
					Object.defineProperty(Comment.prototype, 'source', source_handler);
				}
				if (!ProcessingInstruction.prototype.hasOwnProperty('source')) {
					Object.defineProperty(ProcessingInstruction.prototype, 'source', source_handler);
				}
				//if (!Document.prototype.hasOwnProperty('source')) {
				//    Object.defineProperty(Document.prototype, 'source', source_handler);
				//}

				const store_handler = {
					get: function () {
						if (!this) return null;
						if ((this.namespaceURI || "").indexOf('www.w3.org') == -1) {
							return (this.ownerDocument || this).source;
						}
						let scope_store = this.closest(`[xo-store],[xo-source],[xo-stylesheet]`) || document.createElement("p");
						let store_attr = scope_store.getAttributeNode && (scope_store.getAttributeNode("xo-store") || scope_store.hasAttribute("xo-stylesheet") && scope_store.getAttributeNode("xo-source")) || null;
						if (store_attr) {
							// These aliases follow navigation; a cached invocation must not freeze them.
							if (["seed", "active"].includes(store_attr.value)) return xover.stores[store_attr.value];
							if (Object.prototype.hasOwnProperty.call(store_attr, "store")) return store_attr.store;
							if (Object.prototype.hasOwnProperty.call(store_attr, "source")) {
								const source = store_attr.source;
								const source_document = source && (source.document || source.ownerDocument || source);
								const tag = source_document && source_document.source && source_document.source.tag;
								return tag && xover.stores[tag] || source;
							}
							const store = xover.stores[store_attr.value] || xover.references.source.call(store_attr);
							if (store) Object.defineProperty(store_attr, 'store', { value: store, configurable: true, writable: true, enumerable: false });
							return store;
						}
						if (xover.mode === "modern" || !scope_store.hasAttribute("xo-source")) return null;

						let source_attr = scope_store.getAttributeNode("xo-source");
						let source = xover.references.source.call(source_attr);
						let resolve_legacy_store = function (source, wait_until_ready = true) {
							let source_document = source && (source.document || source);
							let first_node = source_document && source_document.firstElementChild;
							if (!first_node) {
								let no_content = source_document && [...source_document.childNodes].some(node =>
									node.nodeType === Node.COMMENT_NODE && node.data.trim() === "ack:no-content"
								);
								if (no_content) return xover.stores[source_attr.value] || source;
								if (wait_until_ready && source) {
									return (async function () {
										await source.ready;
										return resolve_legacy_store(source, false);
									})();
								}
								return null;
							}
							if (first_node.namespaceURI === xover.spaces.xhtml) return null;
							return xover.stores[source_attr.value] || source;
						}
						return resolve_legacy_store(source);
					}
				}

				if (!Text.prototype.hasOwnProperty('store')) {
					Object.defineProperty(Text.prototype, 'store', store_handler);
				}
				if (!Attr.prototype.hasOwnProperty('store')) {
					Object.defineProperty(Attr.prototype, 'store', store_handler);
				}
				if (!Element.prototype.hasOwnProperty('store')) {
					Object.defineProperty(Element.prototype, 'store', store_handler);
				}
				if (!Comment.prototype.hasOwnProperty('store')) {
					Object.defineProperty(Comment.prototype, 'store', store_handler);
				}
				if (!ProcessingInstruction.prototype.hasOwnProperty('store')) {
					Object.defineProperty(ProcessingInstruction.prototype, 'store', store_handler);
				}

				if (!Node.prototype.hasOwnProperty('stylesheet')) {
					Object.defineProperty(Node.prototype, 'stylesheet', {
						get: function () {
							let section = xover.references.closestSection(this) || document.createElement("p");
							let source = section.getAttributeNode("xo-stylesheet") || section.getAttributeNode("xo-source");
							return source && source.source || null;
						}
					});
				}

				if (!Node.prototype.hasOwnProperty('section')) {
					Object.defineProperty(Node.prototype, 'section', {
						get: function () {
							////if (this.ownerDocument instanceof XMLDocument) {
							////    return undefined
							////} else { /* Some nodes like processing-instructions have no closest method */
							////let host = this.host;
							//let target = this.parentNode && typeof (this.parentNode.closest) === 'function' && this.parentNode.closest(`[xo-source],[xo-stylesheet],[xo-store]`) || this.host || this.ownerDocument;
							let target = xover.references.closestSection(this) || this.host || this.ownerDocument
							return target;
							//}
						}
					});
				}

				Node.prototype.normalizeNamespaces = function () {
					let normalized = xover.xml.normalizeNamespaces(this)
					let target = this instanceof Document ? this.documentElement : this;
					target.replaceWith(normalized instanceof Document ? normalized.documentElement : normalized)
					return this;
				}

				const remove_function = function (settings = {}) {
					if (settings.silent || !this.reactive) {
						Element.remove.apply(this);
						return this;
					}
					let beforeRemove = new xover.listener.Event('beforeRemove', { target: this, srcEvent: event }, this);
					window.dispatchEvent(beforeRemove);
					if (beforeRemove.cancelBubble || beforeRemove.defaultPrevented) return;
					let parentNode = this.parentNode;
					let nextSibling = this.nextSibling;
					let previousSibling = this.previousSibling;
					let parentElement = this.parentElement;

					//let store = this.ownerDocument.store
					////this.ownerDocument.store = (this.ownerDocument.store || xover.stores[xover.data.hashTagName(this.ownerDocument)]) /*Se comenta para que quede el antecedente de que puede traer problemas de desempeño este enfoque. Nada grave*/
					//if (store) { /*Asumimos que el store es administrado correctamente por la misma clase. Garantizar que se mantenga la referencia*/
					//    store.takeSnapshot();
					//}
					//let context_store = this.store;
					//if (context_store) {
					//    context_store.save();
					//}
					let event_type = 'remove', node = this;
					//let matching_listeners = xover.listener.matches(node, event_type);

					Element.remove.apply(this, arguments);

					let descriptor = Object.getPropertyDescriptor(this, 'formerParentNode') || { writable: true };
					if (!this.formerParentNode && (descriptor.hasOwnProperty("writable") ? descriptor.writable : true)) {
						let node = this;
						let descriptor_formerParentNode = Object.getPropertyDescriptor(node, 'formerParentNode') || { writable: true };
						if (!node.formerParentNode && (descriptor_formerParentNode.hasOwnProperty("writable") ? descriptor_formerParentNode.writable : true)) {
							Object.defineProperty(node, 'formerParentNode', { value: parentNode, writable: true, configurable: true });
						}
						let descriptor_formerPreviousSibling = Object.getPropertyDescriptor(node, 'formerPreviousSibling') || { writable: true };
						if (!node.formerPreviousSibling && (descriptor_formerPreviousSibling.hasOwnProperty("writable") ? descriptor_formerPreviousSibling.writable : true)) {
							Object.defineProperty(node, 'formerPreviousSibling', { value: previousSibling, writable: true, configurable: true });
						}
						let descriptor_formerNextSibling = Object.getPropertyDescriptor(node, 'formerNextSibling') || { writable: true };
						if (!node.formerNextSibling && (descriptor_formerNextSibling.hasOwnProperty("writable") ? descriptor_formerNextSibling.writable : true)) {
							Object.defineProperty(node, 'formerNextSibling', { value: nextSibling, writable: true, configurable: true });
						}
					}
					//if (this.ownerDocument.selectSingleNode && store) {
					//    //let refresh = !parent.selectSingleNode('//@state:refresh');
					//    //if (refresh) {
					//    //store = (store || xover.stores[xover.data.hashTagName(this.ownerDocument)])
					//    if (store) {
					//        if (parentElement) {
					//            //parentNode.setAttributeNS(xover.spaces["state"], "state:refresh", "true");
					//            ////parentNode = (parentNode.ownerDocument.store.find(parentNode) || parentNode); //Se quita para que la operación de borrado sólo ocurra en el documento actual
					//            store.render();
					//        } /*else { //Removed because replaceBy removes everything and then inserts new_elements
					//            delete xover.stores[store.tag]
					//        }*/
					//    }
					//    //}
					//    //parentNode.setAttributeNS(null, "state:refresh", "true");
					//    //parentNode.ownerDocument.store = (parentNode.ownerDocument.store || xover.stores[xover.data.hashTagName(parentNode.ownerDocument)]);
					//    //parentNode.setAttributeNS(xover.spaces["state"], "state:refresh", "true");
					//    //return new Promise(resolve => {
					//    //    setTimeout(() => {
					//    //        xover.stores.active.render();
					//    //        resolve(true);
					//    //    }, 50);
					//    //});
					//window.dispatchEvent(new xover.listener.Event('remove', { listeners: matching_listeners }, this));
					//}
					/*!(this instanceof HTMLElement) && xover.site.sections.filter(el => el.store && el.store === this.store).forEach((el) => el.render())*/
					return this;
				}

				Element.prototype.remove = remove_function;
				HTMLSelectElement.prototype.remove = remove_function;

				Node.prototype.modify = function (fn, ...args) {
					fn.call(this, this, ...args);
					return this;
				}

				Node.prototype.removeChild = function (child) {
					let parentNode = this;
					Element.removeChild.call(this, child);
					let descriptor = Object.getPropertyDescriptor(child, 'formerParentNode') || { writable: true };
					if (!child.parentNode && (descriptor.hasOwnProperty("writable") ? descriptor.writable : true)) {
						Object.defineProperty(child, 'formerParentNode', { value: parentNode, writable: true }); //Si un elemento es borrado, pierde la referencia de parentElement y parentNode, pero con esto recuperamos cuando menos la de parentNode. La de parentElement no la recuperamos para que de esa forma sepamos que es un elemento que está desconectado. Métodos como "closest" dejan de funcionar cuando el elemento ya fue borrado.
					}
					return child;
				}

				Element.prototype.setAttributes = function (attributes) {
					if (!attributes) return;
					self = this
					let responses = [];
					for (let [attribute, value] of Object.entries(attributes)) {
						responses.push(self.setAttribute(attribute, value));
					}
					return this;
				}

				Node.textContent = Node.textContent || Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
				Object.defineProperty(Node.prototype, 'textContent',
					// Passing innerText or innerText.get directly does not work,
					// wrapper function is required.
					{
						get: function () {
							return Node.textContent.get.call(this);
						},
						set: function (value) {
							//if (this.textContent != value) {
							//    Node.textContent.set.call(this, value);
							//    if (this.namespaceURI && this.namespaceURI.indexOf('www.w3.org') != -1 && this.selectSingleNode(`//xsl:comment/text()[contains(.,'Session stylesheet')]`)) {
							//        this.ownerDocument.store.render(); //xover.stores.active.documentElement && xover.stores.active.documentElement.setAttributeNS(xover.spaces["state"], "state:refresh", "true");
							//    }
							//    //return Node.textContent.set.call(this, value);
							//    return this.firstChild;
							//} else {
							Node.textContent.set.call(this, value);
							return this.firstChild;
							//}
						}
					}
				);

				Object.defineProperty(Node.prototype, 'value',
					{
						get: function () {
							let value = this.textContent;
							if (this instanceof Comment && value.indexOf("ack:") == 0) {
								value = ''
							}
							return value;
						},
						set: function (value) {
							this.textContent = value;
						}
					}
				);

				Object.defineProperty(Text.prototype, 'value',
					{
						get: function () {
							return this.textContent;
						},
						set: function (value) {
							this.textContent = value;
						}
					}
				);

				Object.defineProperty(ProcessingInstruction.prototype, 'textContent',
					// Passing innerText or innerText.get directly does not work,
					// wrapper function is required.
					{
						get: function () {
							return Node.textContent.get.call(this);
						},
						set: function (value) {
							if (this.textContent != value) {
								this.replaceBy(this.ownerDocument.createProcessingInstruction('xml-stylesheet', value));
								Node.textContent.set.call(this, value);
								if (this.namespaceURI && this.namespaceURI.indexOf('www.w3.org') != -1 && this.selectSingleNode(`//xsl:comment/text()[contains(.,'Session stylesheet')]`)) {
									this.ownerDocument.store.render(); //xover.stores.active.documentElement && xover.stores.active.documentElement.setAttributeNS(xover.spaces["state"], "state:refresh", "true");
								} else if (this.ownerDocument && this.ownerDocument.selectSingleNode && this.ownerDocument.store) {
									//this.setAttributeNS(xover.spaces["state"], "state:refresh", "true");
									this.ownerDocument.store.render();
								}
								return Node.textContent.set.call(this, value);
							} else {
								return Node.textContent.set.call(this, value);
							}
						}
					}
				);

				Object.defineProperty(Array.prototype, 'searchText',
					{
						value: function (search, { caseSensitive = false, accentSensitive = false, literal = true } = {}) {

							if (!accentSensitive) {
								search = search.normalize('NFD').replace(/[\u0300-\u036f]/g, "");
							}
							if (literal) {
								search = search.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&');
								search = search.replace(/[\s]/g, '\\$&+');
							}
							search = new RegExp(search, caseSensitive ? "" : "i");

							return this.filter(el => el.value && el.value.normalize('NFD').replace(/[\u0300-\u036f]/g, "").match(search) || typeof (el) === 'string' && el.normalize('NFD').replace(/[\u0300-\u036f]/g, "").match(search) || typeof (el.toString) === 'function' && el.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, "").match(search));
						},
						writable: true, enumerable: false, configurable: false
					}
				);

				const removeAll = {
					value: function (...args) {
						let items = [NodeList, Array].includes(this.constructor) && this || args;
						args = [NodeList, Array].includes(this.constructor) && args || [];
						let removed = [];
						for (let el of items) {
							removed.unshift(el);
							if (typeof (el) == 'object' && el && "remove" in el) {
								el.remove.apply(el, args);
							}
						}
						items.length = 0;
						return removed;
					},
					writable: false, enumerable: false, configurable: false
				}

				const select = {
					value: function (...args) {
						let new_array = []
						for (let node of this) {
							new_array = new_array.concat(node.selectNodes(...args))
						}
						return new_array;
					},
					writable: false, enumerable: false, configurable: false
				}
				Object.defineProperty(NodeList.prototype, 'select', select);

				Object.defineProperty(Array.prototype, 'remove', removeAll);
				Object.defineProperty(NodeList.prototype, 'remove', removeAll);
				Object.defineProperty(Array.prototype, 'removeAll', removeAll);
				Object.defineProperty(NodeList.prototype, 'removeAll', removeAll);

				let element_proxy = new Proxy(Node, {
					get: function (target, name) {
						return target[name];
					},
					set: async function (target, name, value) {
						let refresh;
						if (value && ['object', 'function'].includes(typeof (value))) {
							throw (new Error('State value is not valid type'));
						}
						if (target[name] != value) {
							refresh = true
						}
						target[name] = value
						let return_value
						if (refresh) {
							let name = name, value = value;
							await self.sources.load();
							if ([...Object.values(self.sources || {})].filter(stylesheet => {
								return !!(stylesheet || window.document.createElement('p')).selectSingleNode(`//xsl:stylesheet/xsl:param[@name='state:${name}']`)
							}).length) {
								console.log(`Rendering ${document.tag} triggered by state:${name}`);
								self.render(/*true*/);
							};
						}
					}
				})

				if (!Document.prototype.hasOwnProperty('reactive')) {
					Object.defineProperty(Document.prototype, 'reactive', {
						get: function () {
							return !(this.disconnected)
						},
						enumerable: true,
						configurable: true
					})
				}

				if (!Element.prototype.hasOwnProperty('reactive')) {
					Object.defineProperty(Element.prototype, 'reactive', {
						get: function () {
							return this.ownerDocument.reactive && !(this.disconnected || this.inert || this.disconnected === undefined && ["http://www.w3.org/1999/xhtml", "http://www.w3.org/2000/svg"].includes(this.namespaceURI) && !this.checkVisibility())
						},
						enumerable: true,
						configurable: true
					})
				}

				if (!Attr.prototype.hasOwnProperty('reactive')) {
					Object.defineProperty(Attr.prototype, 'reactive', {
						get: function () {
							return this.disconnected === undefined ? this.ownerElement && this.ownerElement.reactive : !this.disconnected;
						},
						enumerable: true,
						configurable: true
					})
				}

				if (!Text.prototype.hasOwnProperty('reactive')) {
					Object.defineProperty(Text.prototype, 'reactive', {
						get: function () {
							return this.disconnected === undefined ? this.parentElement && this.parentElement.reactive : !this.disconnected;
						},
						enumerable: true,
						configurable: true
					})
				}

				if (!Node.prototype.hasOwnProperty('silenced')) {
					Object.defineProperty(Node.prototype, 'silenced', {
						get: function () {
							return !![...xover.listener.silenced].find(([xpath, enabled]) => enabled && this.matches(xpath))
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('disconnect')) {
					Object.defineProperty(Node.prototype, 'disconnect', {
						value: function (reconnect = 1) {
							if (this.disconnected) reconnect = 0;
							this.disconnected = true;

							let document = (this.ownerDocument || this);

							for (let [observer, config] of document.observers || []) {
								let pending_records = observer.takeRecords();
								observer.disconnect();
								if (reconnect || pending_records.length) {
									xover.delay(reconnect).then(() => {
										observer.observe(document, config);
									});
								}
							}
							if (reconnect) {
								xover.delay(reconnect).then(() => {
									delete this.disconnected;
								});
							}
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('applyAttributes')) {

					Object.defineProperty(Node.prototype, 'applyAttributes', {
						enumerable: false,
						value: function () {
							return null
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('hasAttribute')) {

					Object.defineProperty(Node.prototype, 'hasAttribute', {
						enumerable: false,
						value: function () {
							return null
						}
					})
				}

				if (!Element.prototype.hasOwnProperty('applyAttributes')) {
					const boolean_attrs = [
						"@allowfullscreen",  // iframe
						"@async",            // script
						"@autofocus",        // input, button, select, textarea
						"@autoplay",         // audio, video
						"@checked",          // input (type="checkbox" or "radio")
						"@controls",         // audio, video
						"@default",          // track
						"@defer",            // script
						"@disabled",         // button, fieldset, input, optgroup, option, select, textarea
						"@formnovalidate",   // button, input (type="submit")
						"@hidden",           // global attribute
						"@ismap",            // img
						"@itemscope",        // any element (Microdata API)
						"@loop",            // audio, video
						"@multiple",         // input (type="file"), select
						"@muted",            // audio, video
						"@nomodule",         // script
						"@novalidate",       // form
						"@open",            // details, dialog
						"@readonly",         // input, textarea
						"@required",         // input, select, textarea
						"@reversed",         // ol
						"@selected",         // option
						"@playsinline",      // video
						"@draggable",        // global attribute (treated as a boolean in some scenarios)
						"@spellcheck",       // global attribute (treated as a boolean in some scenarios)
						"@translate"         // global attribute (treated as a boolean in some scenarios)
					];
					Object.defineProperty(Element.prototype, 'applyAttributes', {
						enumerable: false,
						value: function (source = [], options = {}) {
							const target = this;
							let { static = [], swap = [] } = options;
							let sources = !source.nodeType && typeof source[Symbol.iterator] === 'function' && source.length && [].constructor != source.constructor ? [...source].flat() : [source];
							for (let source of sources.flat(Infinity)) {
								if (source.nodeType === Node.ELEMENT_NODE /*&& (target.id || source.id) == (source.id || target.id)
                                    && target.getAttribute("xo-source") == source.getAttribute("xo-source")
                                    && target.getAttribute("xo-stylesheet") == source.getAttribute("xo-stylesheet")
                                    && target.getAttribute("xo-scope") == source.getAttribute("xo-scope")*/
								) {
									let static_attrs = static || [];
									let swap_attrs = [...boolean_attrs, "@class", "@style"].filter(item => !static_attrs.includes(item))/*.concat(["@class"].filter(() => swap.find(item => item[0] == '.'))).concat(["@style"].filter(() => swap.find(item => item.indexOf('style:') == 0))))*/;
									for (let attr of [...target.attributes].filter(attr => !source.hasAttribute(attr.name) && boolean_attrs.concat(swap).includes(`@${attr.name}`) && !static_attrs.includes(`@${attr.name}`))) {
										if (boolean_attrs.includes(`@${attr.name}`)) {
											target[attr.name] = false;
										}
										target.removeAttribute(attr.name)
									}
									let attributes = [...source.attributes].filter(attr => !static.includes(`@${attr.name}`) || swap_attrs.includes(`@${attr.name}`) || attr.name === "class" && swap.find(item => item[0] == '.') || attr.name === "class" && static.find(item => item[0] == '.'));
									target.applyAttributes(attributes, { static, swap });
								} else if (source.nodeType == Node.ATTRIBUTE_NODE) { //[...new_node.attributes].filter(attr => !attr.namespaceURI) //Is it necessary to copy attributes with namespaces?
									const attr = source;
									//if (static.contains(`@${attr.name}`) && !static.contains(`-@${attr.name}`)) continue;
									const target_attr = target.attributes[attr.name];
									if (attr.isEqualNode(target_attr)) {
										// Attribute text alone does not carry the concrete node selected by
										// a render. Refresh these bindings even when xo-scope itself has
										// the same selector, otherwise a component keeps the old response.
										for (const prop of ['source', 'scope', 'store']) {
											if (Object.prototype.hasOwnProperty.call(attr, prop)) Object.defineProperty(target_attr, prop, { value: attr[prop], configurable: true, writable: true, enumerable: false });
										}
										continue;
									}
									source = attr.ownerElement;
									if (attr.name == "class") {
										if (!target.hasAttribute(attr.name)) target.setAttribute(attr.name, "");
										const static_classes = (static || []).filter(el => el[0] == ".");
										if (swap && swap.includes('@class')) {
											target.className = attr.value
										} else {
											for (const class_name of [...target.classList].filter(class_name => swap.includes(`.${class_name}`) && !source.classList.contains(class_name))) {
												target.classList.remove(class_name)
											}
											for (const class_name of [...source.classList].filter(class_name => !target.classList.contains(class_name) && !static_classes.includes("@class") && !static_classes.includes(`.${class_name}`))
											) {
												if (class_name[0] == "-") {
													target.classList.remove(class_name.slice(1))
												} else {
													target.classList.add(class_name)
												}
											}
										}
									} else if (attr.name == "style") {
										if (!target.hasAttribute(attr.name)) target.setAttribute(attr.name, "");
										if (swap && swap.includes('@style')) {
											target.style = attr.value
											continue;
										}
										for (const [property] of [...target.attributeStyleMap].filter(([prop]) => swap.includes(prop))) {
											target.attributeStyleMap.delete(property);
										}
										for (const [property] of [...source.attributeStyleMap]) {
											target.style[property] = source.style[property];
											//target.attributeStyleMap.set(property, source.attributeStyleMap.get(property)) /*This method throws an error for some valid styles*/
										}
									} else {
										target.setAttributeNode(attr.cloneNode(true));
										if (["value"].includes(attr.name) && target[attr.name] != attr.value/*target.getAttribute(attr.name) != attr.value*/) {
											target[attr.name] = attr.value
										}
									}
								}
							}
						}
					})
				}

				MutationObserver.observe = MutationObserver.observe || MutationObserver.prototype.observe;
				MutationObserver.prototype.observe = function (target, options) {
					target.observers = target.observers || new Map();
					target.observers.set(this, options);
					return typeof ((MutationObserver || this).observe) === 'function' && (MutationObserver || this).observe.apply(this, arguments) || false;
				}

				if (!Node.prototype.hasOwnProperty('connect')) {
					Object.defineProperty(Node.prototype, 'connect', {
						value: function () {
							//let observer;
							//if (this instanceof Document && this.observer) {
							//    observer = (this.ownerDocument || this).observer;
							//}
							//observer && observer.connect();
							delete this.disconnected
							let document = (this.ownerDocument || this);
							for (let [observer, config] of document.observers || []) {
								observer.observe(document, config);
							}
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('freeze')) {
					Object.defineProperty(Node.prototype, 'freeze', {
						value: function (reconnect = 1) {
							this.frozen = true;
							if (reconnect) {
								xover.delay(reconnect).then(async () => {
									this.unfreeze();
								});
							}
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('unfreeze')) {
					Object.defineProperty(Node.prototype, 'unfreeze', {
						value: function () {
							delete this.frozen
						}
					})
				}

				HTMLElement.attachShadow = HTMLElement.attachShadow || HTMLElement.prototype.attachShadow;
				HTMLElement.prototype.attachShadow = function (options) {
					this.shadowMode = `${options.mode}`;
					return HTMLElement.attachShadow.call(this, options);
				};


				HTMLElement.prototype.silenceAttribute = function (attr) {
					this.silencedAttributes = this.silencedAttributes || new Map();
					if (attr) {
						this.silencedAttributes.set(attr instanceof Attr ? attr.name : attr, false)
					}
					return this.silencedAttributes;
				}

				Element.prototype.setAttributeNS = function (namespace, attribute, value, options = {}) {
					if (options.silent) {
						typeof (this.silenceAttribute) == 'function' && this.silenceAttribute(attribute)
					}
					if (!this.reactive || options.silent) {
						if (value == null) {
							Element.removeAttributeNS.call(this, namespace, attribute);
						} else {
							Element.setAttributeNS.call(this, namespace, attribute, value);
						}
						return this;
					}
					let target = this;
					let attribute_node;
					if (namespace) {
						let { prefix, name: attribute_name } = xover.xml.getAttributeParts(attribute);
						if (prefix && prefix != "xmlns" && !target.resolveNS(prefix)) {
							target.setAttributeNS(xover.spaces["xmlns"], `xmlns:${prefix}`, namespace)
						}
						attribute_node = target.getAttributeNodeNS(namespace, attribute_name)
					} else {
						attribute_node = target.getAttributeNode(attribute)
					}

					attribute_node = attribute_node || this.createAttributeNS(namespace, attribute, value);
					attribute_node.value = value;
					return this;
				}

				Element.prototype.setAttribute = function (attribute, value, options = {}) {
					if (!attribute) return Promise.reject("Attribute name is required");
					let target = this;
					let [attribute_name, prefix] = attribute.split(":").reverse();
					let namespace = prefix != null ? this.resolveNS(prefix) || xover.spaces[prefix] : null;
					if (namespace !== null) {
						target.setAttributeNS(namespace, attribute, value, options);
					} else {
						Element.setAttribute.call(this, attribute, value);
					}
					if (["value"].includes(attribute) && target.hasOwnProperty(attribute) && target[attribute] != `${value}`) {
						target[attribute] = value
					}
					return this;
				}

				Element.prototype.importAttributeNode = function (attr, options = {}) {
					if (!attr) return this.ownerDocument.createComment("ack:null");
					attr = attr.ownerElement && attr.ownerElement !== this && attr.cloneNode(true) || attr;
					if (options.silent) attr.silent = options.silent;
					return this.setAttributeNode(attr);
				}

				//Element.prototype.setAttributeNode = function (attribute, options = {}) {
				//    let disconnected = this.disconnected;
				//    if (!this.reactive || options.silent) {
				//        this.disconnect()
				//    }
				//    Element.setAttributeNode.apply(this, [attribute])
				//    if (!disconnected) xover.delay(1).then(() => this.connect())
				//    return this;
				//}

				Element.prototype.set = function (...args) {
					if (!args.length) return Promise.reject("Nothing to set");
					if (args[0] instanceof Text) {
						this.textContent = args[0];
					} else if (typeof (args[0]) === 'function') {
						args[0].apply(this, [this]);
					} else if (typeof (args[0]) === 'string') {
						let is_attribute = !!args[0].match(/^@/, '');
						args[0] = args[0].replace(/^@/, '')
						if (typeof (args[2]) === 'string') {
							this.setAttributeNS(args[2], args[0], args[1])
						} else if (args[1] === undefined) {
							if (this.hasAttribute(args[0])) {
								this.removeAttribute(args[0])
							} else {
								this.textContent = args[0];
							}
						} else if (typeof (args[1]) === 'function') {
							if (this.hasAttribute(args[0])) {
								this.setAttribute(args[0], args[1])
							} else {
								let attribute = this.createAttribute(args[0], null);
								attribute.value = args[1]
							}
						} else {
							this.setAttribute.apply(this, [args.shift(), args.shift(), ...args])
						}
					} else if (args[0] instanceof Attr) {
						if (typeof (args[args.length - 1]) === 'string') {
							this.setAttributeNodeNS(args[args.length - 1], args[0])
						} else {
							this.setAttributeNode(args[0].parentNode ? args[0].cloneNode() : args[0])
						}
					} else if (args[0] instanceof Node) {
						this.append(args[0]);
					} else {
						return Promise.reject("Couldn't set argument")
					}
					return this;
				}

				Element.getAttribute = Element.getAttribute || Element.prototype.getAttribute;
				Element.getAttributeNS = Element.getAttributeNS || Element.prototype.getAttributeNS;

				//Element.prototype.getAttribute = function (attribute) {
				//    let target = this;
				//    if (this.ownerDocument && this.ownerDocument.store) {
				//        attribute = attribute.replace(/^@/, "");
				//    }

				//    if (this.hasAttribute(attribute)) {
				//        return Element.getAttribute.call(this, attribute)
				//    }

				//    let attribute_node = target.getAttributeNode(attribute);
				//    return attribute_node ? attribute_node.value : null;
				//}

				let generic_attributeNode = function () {
					return new Comment("ack:not-supported");
				}
				Comment.prototype.getAttribute = function () { return null };
				Node.prototype.getAttributeNode = generic_attributeNode;
				let generic_attribute = function () {
					return null;
				}
				Node.prototype.getAttribute = generic_attribute;
				Node.prototype.querySelector = generic_attribute;
				let generic_attributeNodeArray = function () {
					return [];
				}
				Node.prototype.querySelectorAll = generic_attributeNodeArray;
				Element.prototype.getAttributes = function (attributes = []) {
					let node = this;
					let return_attributes = Object.fromEntries(Object.values(node.attributes).filter(el => attributes.includes(el.name) || !attributes.length && el.namespaceURI != xover.spaces["xmlns"]).map(el => [el.name, el.value]))
					return return_attributes;
				}

				Element.prototype.getAttributeNodes = function (attributes = []) {
					let node = this;
					let return_attributes = Object.values(node.attributes).filter(el => attributes.includes(el.name) || !attributes.length && el.namespaceURI != xover.spaces["xmlns"]).map(el => el)
					return return_attributes;
				}

				if (!Node.prototype.hasOwnProperty('attribute')) {
					Object.defineProperty(Node.prototype, 'attribute', {
						enumerable: false,
						get: function () {
							let element = this.nodeType === Node.ELEMENT_NODE ? this : null;
							let attributes = element ? element.attributes : {};
							; return new Proxy({}, {
								get: function (self, key) {
									let attribute = attributes[key];
									return attribute ? attribute.value : null;
								},
								set: function (self, key, value) {
									if (element) {
										element.setAttribute(key, value)
										return element.getAttributeNode(key)
									} else {
										return null
									}
								}
							})
						}
					})
				}

				Node.attr = Node.attr || Node.prototype.attr;
				Node.prototype.attr = function () {
					return null
				}

				Element.attr = Element.attr || Element.prototype.attr;
				Element.prototype.attr = function () {
					return this.getAttribute.apply(this, arguments)
				}

				Element.getAttributeNode = Element.getAttributeNode || Element.prototype.getAttributeNode;
				Element.getAttributeNodeNS = Element.getAttributeNodeNS || Element.prototype.getAttributeNodeNS;
				Element.prototype.getTextNodes = function (attribute) {
					return [...this.childNodes].filter(node => node instanceof Text)
				}

				Element.prototype.getTextNode = function (attribute) {
					return this.getTextNodes()[0] || this.createTextNode()
				}

				Element.prototype.getAttributeNode = function (attribute) {
					attribute = `${attribute}`//(attribute instanceof Attr ? attribute.value : attribute);

					if (this.hasAttribute(attribute)) {
						return Element.getAttributeNode.call(this, attribute)
					}
					let namespace;
					let { prefix, name: attribute_name } = xover.xml.getAttributeParts(attribute);
					namespace = prefix && (this.resolveNS(prefix) || xover.spaces[prefix]);
					if (!namespace) {
						return Element.getAttributeNode.call(this, attribute);
					} else {
						return Element.getAttributeNodeNS.call(this, namespace, attribute_name);
					}
				}

				Element.prototype.getAttributeNodeOrMock = function (...args) {
					let attribute_node = this.getAttributeNode.apply(this, args) || this.createAttribute.apply(this, [args[0], null, ...args.splice(2)]);
					return attribute_node;
				}

				Element.prototype.getAttributeNodeNSOrMock = function (...args) {
					let attribute_node = this.getAttributeNodeNS.apply(this, args) || this.createAttributeNS.apply(this, [args[0], args[1], null, ...args.splice(3)]);
					return attribute_node;
				}

				Element.prototype.get = function (...args) {
					let node = this.getAttributeNode.apply(this, args) || this.selectFirst.apply(this, args);
					return node;
				}

				Element.prototype.createTextNode = function (value = '') {
					let node = (value === null && this.cloneNode() || this)
					let parentNode = this;
					let new_text_node;
					new_text_node = node.ownerDocument.createTextNode(value || '');
					Object.defineProperty(new_text_node, 'nil', { get: function () { return !new_text_node.textContent } });
					this.appendChild(new_text_node)
					return new_text_node;
				}

				Element.prototype.createAttribute = function (attribute, value = '') {
					//attribute = attribute.replace(/^@/, "");
					let node = (value === null && this.cloneNode() || this)
					let parentNode = this;
					let new_attribute_node;
					let { prefix, name: attribute_name } = xover.xml.getAttributeParts(attribute);
					let namespace = prefix && (this.resolveNS(prefix) || xover.spaces[prefix]);
					if (!namespace) {
						Element.setAttribute.call(node, attribute, value);
					} else {
						Element.setAttributeNS.call(node, namespace, attribute, value);
					}
					new_attribute_node = Element.getAttributeNode.call(node, attribute);
					if (value === null) {
						Element.removeAttribute.call(node, attribute);
						let descriptor = Object.getPropertyDescriptor(new_attribute_node, 'parentNode') || { writable: true };
						if (descriptor.hasOwnProperty("writable") ? descriptor.writable : true) {
							Object.defineProperty(new_attribute_node, 'parentNode', { get: function () { return parentNode } });
						}
					}
					Object.defineProperty(new_attribute_node, 'nil', { value: true, writable: true, editable: true });
					return new_attribute_node;
				}

				Element.prototype.createAttributeNS = function (namespace_URI, attribute, value = '') {
					//attribute = attribute.replace(/^@/, "");
					let node = (value === null && this.cloneNode() || this)
					let parentNode = this;
					let new_attribute_node;
					if (namespace_URI) {
						let { prefix, name: attribute_name } = xover.xml.getAttributeParts(attribute);
						if (!this.hasAttributeNS(namespace_URI, attribute_name)/* && (this.namespaceURI || '').indexOf("http://www.w3.org") !== 0*/) {
							Element.setAttributeNS.call(node, namespace_URI, attribute, value);
						}
						new_attribute_node = Element.getAttributeNodeNS.call(node, namespace_URI, attribute_name);
					} else {
						if (!node.hasAttribute(attribute)/* && (node.namespaceURI || '').indexOf("http://www.w3.org") !== 0*/) {
							Element.setAttribute.call(node, attribute, value);
						}
						new_attribute_node = Element.getAttributeNode.call(node, attribute);
					}
					if (value === null) {
						Element.removeAttribute.call(node, attribute);
						let descriptor = Object.getPropertyDescriptor(new_attribute_node, 'parentNode') || { writable: true };
						if (descriptor.hasOwnProperty("writable") ? descriptor.writable : true) {
							Object.defineProperty(new_attribute_node, 'parentNode', { get: function () { return parentNode } });
						}
					}

					Object.defineProperty(new_attribute_node, 'nil', { value: true, writable: true, editable: true });
					return new_attribute_node;
				}

				if (!XMLDocument.prototype.hasOwnProperty('body')) {
					Object.defineProperty(XMLDocument.prototype, 'body', {
						get: function () {
							if (this instanceof XMLDocument) {
								return this.documentElement
							} else {
								return this.querySelector('body')
							}
						}
					});
				}

				Element.prototype.toggleAttribute = function (attribute, value, otherwise_value = null) {
					value = typeof value === 'function' && value.call(this) || value && value.constructor === {}.constructor && JSON.stringify(value) || value != null && String(value) || value;
					if (this.getAttribute(attribute) == value) {
						this.setAttribute(attribute, otherwise_value)
					} else {
						this.setAttribute(attribute, value)
					}
					return this;
				}
				//Element.prototype.toggle = Element.prototype.toggleAttribute;

				Element.prototype.removeAttributeNS = function (namespace_URI, attribute, value, refresh = false) {
					let target = this;
					let attribute_node = target.getAttributeNodeNS(namespace_URI, attribute);
					attribute_node && attribute_node.remove();
				}

				Element.prototype.scrollIntoView = function (...args) {
					if (typeof (Element.scrollIntoView) === 'function') Element.scrollIntoView.apply(this, args)
					this.dispatch('scrollIntoView')
				}

				//Element.prototype.removeAttribute = function (attribute, options = {}) {
				//    if (!this.reactive || options.silent) {
				//        return_value = Element.removeAttribute.call(this, attribute)
				//        return this;
				//    }
				//    //if (attribute instanceof Attr) {
				//    //    value = [value, attribute.value].coalesce();
				//    //    attribute = attribute.name;
				//    //} else {

				//    //if (this.ownerDocument && this.ownerDocument.store) {
				//    //    attribute = attribute.replace(/^@/, "");
				//    //}
				//    let attribute_node = this.getAttributeNode(attribute);
				//    attribute_node && attribute_node.remove();
				//    return this;
				//}

				//Element.prototype.removeAttribute = function (attribute, refresh) {
				//    if (!this.hasAttribute(attribute)) return;
				//    let attribute_node = this.getAttributeNode(attribute);
				//    let beforeRemove = new xover.listener.Event('beforeRemove', { target: attribute_node, srcEvent: event });
				//    xover.listener.dispatchEvent(beforeRemove, attribute_node);
				//    if (beforeRemove.cancelBubble || beforeRemove.defaultPrevented) return;
				//    if (this.ownerDocument.selectSingleNode && this.ownerDocument.store) {
				//        //if (attribute != 'state:refresh' && (xover.manifest.server || {}).login && !(xover.session.status == 'authorized')) {
				//        //    return;
				//        //}
				//        let { prefix, name: attribute_name } = xover.xml.getAttributeParts(attribute);
				//        let refresh = Array.prototype.coalesce(refresh, !(["xml", "xmlns"].includes(prefix) || attribute == 'state:refresh'));
				//        Element.removeAttribute.apply(this, arguments);
				//        if (refresh) {
				//            this.ownerDocument.store.render(refresh);
				//        }
				//        let source = this.ownerDocument.source;
				//        source && source.save();
				//    } else {
				//        Element.removeAttribute.apply(this, arguments);
				//    }
				//    xover.listener.dispatchEvent(new xover.listener.Event('remove', { target: attribute_node, element: this, attribute: attribute_node }), this);
				//}

				Attr.prototype.selectSingleNode = function (xpath) {
					return this.ownerDocument.selectSingleNode.apply(this, [xpath]);
				}

				Attr.prototype.getPropertyValue = function (property_name) {
					for (let match of this.value.matchAll(new RegExp(`\\b(${property_name}):([^;]+)`, 'g'))) {
						return match[2]
					}
				}

				Attr.prototype.setPropertyValue = function (property_name, value) {
					this.value = this.value.replace(new RegExp(`\\b(${property_name}):([^;]+)`, 'g'), (match, property) => `${property}:${value}`)
				}

				//Object.defineProperty(Attr.prototype, 'source', {
				//    get: function () {
				//        return xover.sources[this.nodeName]
				//    }
				//})

				//var original_document_documentElement = Object.getOwnPropertyDescriptor(Document.prototype, 'documentElement');
				//Object.defineProperty(Document.prototype, 'documentElement', {
				//    get: function () {
				//        let _documentElement = original_document_documentElement.get.call(this) || this.source && this.fetch && this.fetch() || null;
				//        return original_document_documentElement.get.call(this);
				//    },
				//    set: function (value) { }
				//});


				//Event.srcElement = Event.srcElement || Object.getOwnPropertyDescriptor(Event.prototype, 'srcElement');
				//Object.defineProperty(Event.prototype, 'srcElement', {
				//    get: function () {
				//        let return_value = Event.srcElement.get.call(this);
				//        return_value.event = this;
				//        return return_value
				//    }
				//})

				Object.defineProperty(Attr.prototype, 'value',
					// Passing innerText or innerText.get directly does not work,
					// wrapper function is required.
					{
						get: function () {
							return /*!this.ownerElement ? null : */Attr.value.get.call(this);
						},
						set: function (value) {
							//if (!this.ownerDocument.contains(this.parentNode)) {
							//    return Attr.value.set.call(this, value);
							//}
							let is_html_element = instanceOf.call(this.parentNode, HTMLElement, SVGElement);
							if (this.frozen) return this;
							if (event && (event.type || "").split(/::/, 1).shift() == 'beforeChange' && this.name == ((event.detail || {}).target || {}).name) {
								event.preventDefault();
							}
							if (typeof value === 'function') {
								try {
									value = value.call(this, this);
								} catch (e) {
									console.error(e, this)
								}
							}
							let old_value = this.value;
							let set_event = new xover.listener.Event('set', { element: this.parentNode, attribute: this, value: value, old: old_value }, this);
							window.dispatchEvent(set_event);
							if (set_event.defaultPrevented) return;
							value = (set_event.detail || {}).hasOwnProperty("returnValue") ? set_event.detail.returnValue : value;

							if (value instanceof Node) {
								value = value.value
							} else if (value && value.constructor === {}.constructor) {
								value = JSON.stringify(value)
							}
							let target = this;
							let target_node = this.parentNode;
							let attribute_name = this.localName;
							//let store = /*this.store || */this.ownerDocument.store;
							//let source = store && store.source || null;
							let return_value;
							if (!(!is_html_element && value == null)) {
								value = `${value}`
							};

							if (old_value !== value) {
								let before = new xover.listener.Event('beforeChange', { element: this.parentNode, attribute: this, value: value, old: old_value }, this);
								if (!(event && (event.type || "").split(/::/, 1).shift() == 'beforeChange')) {
									(old_value != value || event && (event.type || "").split(/::/, 1).shift() == 'change') && window.dispatchEvent(before);
								}
								value = (before.detail || {}).hasOwnProperty("returnValue") ? before.detail.returnValue : value;
								//if (before.cancelBubble || before.defaultPrevented) return;
							}
							if (!this.ownerElement && value !== undefined && value !== null) {
								Attr.value.set.call(this, value);
								target_node && target_node.setAttributeNode(this);
							} else if ((value === null/* || value === undefined*/) && !is_html_element) {
								this.nil = value === null;
								this.ownerElement && this.remove()
							} else {
								this.nil = undefined;
								Attr.value.set.call(this, value);
							}
							//if (old_value !== value) {
							//    if (!(old_value === null && this.namespaceURI === 'http://panax.io/xover' && this.localName === 'id')) {
							//        //window.dispatchEvent(new xover.listener.Event('change', { element: this.parentNode, attribute: this, value: value, old: old_value }, this));
							//        if ((this.namespaceURI || '').indexOf("http://panax.io/state") != -1 || Object.values(xover.site.get(this.name) || {}).length) {
							//            xover.site.set(this.name, new Object.push(this.parentNode.getAttribute("xo:id"), value))
							//        }
							//        //let source = this.ownerDocument.source;
							//        //source && source.save && source.save();

							//        ////let context = ((event || {}).srcEvent || event || {}).target && event.srcEvent.target.closest('*[xo-stylesheet]') || store;
							//        ////context && context.render();
							//        //let prefixes = Object.entries(xover.spaces).filter(([key, value]) => this.namespaceURI.indexOf(value) == 0).map(([key]) => key);
							//        //[...top.document.querySelectorAll('[xo-stylesheet]'), ...top.document.querySelectorAll(`[xo-slot="${this.name}"]`)].filter(el => el.store === store).filter(el => el.get('xo-slot') || el.stylesheet.selectFirst(`xsl:stylesheet/xsl:param[@name="${this.name}"]${prefixes.map(prefix => `|xsl:stylesheet/xsl:param[@name="${prefix}:dirty"]`).join('')}`)).forEach((el) => el.render())
							//    }
							//}
							return return_value;

						}
					}
				);

				Object.defineProperty(Attr.prototype, 'get', {
					value: function (name) {
						return this.nodeName == (name || this.nodeName) && this.value || null;
					}
				});

				Object.defineProperty(Node.prototype, 'namespaceURI',
					{
						get: function () {
							return Node.namespaceURI && Node.namespaceURI.get.call(this) || "";
						},
						set: function (value) {
							return Node.namespaceURI && Node.namespaceURI.set.call(this);

						}
					}
				);

				Attr.namespaceURI = Attr.namespaceURI || Object.getOwnPropertyDescriptor(Attr.prototype, 'namespaceURI');
				Object.defineProperty(Attr.prototype, 'namespaceURI',
					{
						get: function () {
							return Attr.namespaceURI.get.call(this) || "";
						},
						set: function (value) {
							return Attr.namespaceURI.set.call(this);

						}
					}
				);

				HTMLTextAreaElement.value = HTMLTextAreaElement.value || Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
				HTMLSelectElement.value = HTMLSelectElement.value || Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
				const value_handler = {
					get: function () {
						return this.constructor.value.get.call(this);
					},
					set: function (value) {
						let return_value = this.constructor.value.set.call(this, [value]);
						if ((event || {}).type !== "change") {
							this.dispatchEvent(new Event('change'));
						}
						return return_value;
					}
				}

				Object.defineProperty(HTMLTextAreaElement.prototype, 'value', value_handler);
				Object.defineProperty(HTMLSelectElement.prototype, 'value', value_handler);

				Attr.prototype.set = function (value, options = {}) {
					//let disconnected = this.disconnected;
					//if (options.silent) {
					//    this.disconnect()
					//}
					this.value = value;
					//if (!disconnected) this.connect()
					////if (!disconnected) xover.delay(100).then(() => this.connect())
					return this;
				}

				Object.defineProperty(Comment.prototype, 'metadata', {
					get: function () {
						let info = xover.xml.createNode(this.data);
						return `template ${info.textContent.replace(/\n/g, '')}`
					}
				});

				Object.defineProperty(Comment.prototype, 'template', {
					get: function () {
						let info = xover.xml.createNode(this.data.replace(/- -/g, '--'));
						let attributes = xover.json.fromAttributes(info.textContent);
						let xpath = "xo:id" in attributes ? `@xo:id="${attributes["xo:id"]}"` : Object.entries(attributes).map(([key, value]) => `@${key}="${value}"`).join(' and ');
						let source = xover.sources[info.getAttribute("file")].cloneNode(true);
						let matches = source.selectNodes(`//xsl:template[${xpath}]`);
						source.selectNodes(`//xsl:comment[contains(.,'<template')]`).remove();
						let node = matches.pop();
						node.prepend(node.ownerDocument.createComment(`ack:source-file: ${info.getAttribute("file")}`));
						return node;
					}
				});

				Object.defineProperty(Node.prototype, 'trace', {
					value: function () {
						try {
							return this.selectNodes(`./comment()[starts-with(normalize-space(.),'debug:trace')]`).map(comment => comment.trace()).flat();
						} catch (e) {
							console.log(e);
							return null;
						}
					}, writable: true, enumerable: false, configurable: false
				});

				Object.defineProperty(Comment.prototype, 'trace', {
					value: function () {
						try {
							return this.section.document.selectNodes(this.textContent.replace(/^debug:trace=/, '').split(/;/).map(ref => ref.replace(/^[^/]+/, `.//*[@xo:id="$&"]`)).join('|'))
						} catch (e) {
							console.log(e)
							return null;
						}
					}
				});

				Comment.prototype.set = function (value) {
					if (this.textContent !== "ack:no_match") {
						this.textContent = value
					}
					return this;
				}

				Comment.prototype.get = function (value) {
					if (this.textContent === value) {
						return this.ownerDocument.createTextNode(this.textContent);
					}
					return null;
				}

				Element.prototype.has = function (attribute_name) {
					return !!this.getAttributeNode(attribute_name);
				}

				Attr.prototype.toggle = function (value, else_value) {
					value = typeof value === 'function' && value.call(this, this.value) || value && value.constructor === {}.constructor && JSON.stringify(value) || value != null && String(value) || value;
					//if (this.value != value) {
					//this.parentNode.store && this.parentNode.store.render();
					//}
					if (this.value == value) {
						this.value = else_value
					} else {
						this.value = value
					}
					//let source = this.ownerDocument.source;
					//source && source.save();
					return this;
				}

				if (!Text.prototype.hasOwnProperty('get')) {
					Text.prototype.reactive = function (value) { }
				}

				if (!Text.prototype.hasOwnProperty('get')) {
					Text.prototype.get = function (key) { }
				}

				if (!Document.prototype.hasOwnProperty('set')) {
					Document.prototype.set = function (value) {
						return this.createComment("ack:no_target")
					}
				}

				if (!Text.prototype.hasOwnProperty('set')) {
					Text.prototype.set = function (value) {
						value = typeof value === 'function' && value(this) || value && value.constructor === {}.constructor && JSON.stringify(value) || value != null && String(value) || value;
						let new_value = this.ownerDocument.createTextNode(value);
						if (this.reactive) {
							let old_value = this.textContent;
							let before_set = new xover.listener.Event('set', { element: this.parentNode, attribute: this, value: new_value, old: old_value }, this);
							window.dispatchEvent(before_set);
							if (before_set.defaultPrevented || event.cancelBubble) return;
							if (old_value == new_value) return;
							let before = new xover.listener.Event('beforeChange', { element: this.parentNode, attribute: this, value: new_value, old: old_value }, this);
							window.dispatchEvent(before);
						}
						this.textContent = new_value;
						return this;
					}
				}

				if (!Attr.prototype.hasOwnProperty('parentNode')) {
					Object.defineProperty(Attr.prototype, 'parentNode', {
						get: function () {
							return this.ownerElement;
						}
					})
				}

				if (!Document.prototype.hasOwnProperty('parentNode')) {
					Object.defineProperty(Document.prototype, 'parentNode', {
						get: function () {
							return this.ownerIframe || null;
						}
					})
				}

				//ProcessingInstruction.remove = ProcessingInstruction.remove || ProcessingInstruction.prototype.remove;
				//ProcessingInstruction.prototype.remove = function (refresh = true) {
				//	ProcessingInstruction.remove.apply(this, arguments);
				//	if (this.ownerDocument && this.ownerDocument.store) {
				//		[document.querySelector(`[xo-source="${this.ownerDocument.store.tag}"][xo-stylesheet='${xover.json.fromAttributes(this.textContent)["href"]}']`)].map(el => el && el.remove());
				//		this.ownerDocument.store.removeStylesheet(this);
				//	}
				//}

				const extendXSLTProcessor = function () {
				XSLTProcessor.importStylesheet = XSLTProcessor.importStylesheet || XSLTProcessor.prototype.importStylesheet;
				XSLTProcessor.prototype.importStylesheet = function (style) {
					if (!this.stylesheet) {//!Object.hasOwnProperty(this, "params")) {
						Object.defineProperty(this, "stylesheet", {
							value: style,
							writable: false,
							enumerable: true,
							configurable: false
						})
					}
					return XSLTProcessor.importStylesheet.call(this, style);
				}

				XSLTProcessor.setParameter = XSLTProcessor.setParameter || XSLTProcessor.prototype.setParameter;
				XSLTProcessor.prototype.setParameter = function (namespaceURI, localName, value) {
					if (!this.params) {//!Object.hasOwnProperty(this, "params")) {
						Object.defineProperty(this, "params", {
							value: new Map(),
							writable: false,
							enumerable: true,
							configurable: false
						})
					}
					this.params.set(`${namespaceURI ? `{namespaceURI}` : ''}${localName}`, value);
					XSLTProcessor.setParameter.call(this, namespaceURI, localName, value);
				}

				let transform_worker, transform_readyPromise;
				let transform_nextId = 1;
				const pending_transforms = new Map();
				XSLTProcessor.prototype.asyncTransform = async function (xmlDoc, xslDoc) {
					// 1) pull out and rekey your params
					const rawParams = this.processor?.params || new Map();
					const params = Object.fromEntries(rawParams);
					for (let key of Object.keys(params)) {
						if (key.includes(':')) {
							let [prefix, local] = key.split(':');
							let ns = xslDoc.resolveNS(prefix) || xover.spaces[prefix];
							if (ns) {
								params[`{${ns}}${local}`] = params[key];
								delete params[key];
							}
						}
					}

					// stringify inputs
					const xml = `${xmlDoc}`;
					const xsl = `${xslDoc}`;

					// 2) lazy-init the worker
					if (!transform_worker) {
						transform_worker = new Worker('./wasm/transform-worker.js', { type: 'module' });

						// if it ever errors, blow it away so next call will re-init
						transform_worker.addEventListener('error', () => {
							transform_worker.terminate();
							transform_worker = null;
							transform_readyPromise = null;
						});

						// resolve when the dotnet runtime is ready
						transform_readyPromise = new Promise(resolve => {
							transform_worker.addEventListener('message', ({ data }) => {
								if (data.ready) {
									resolve();
								}
								else if (data.id && pending_transforms.has(data.id)) {
									const { resolve: res, reject: rej } = pending_transforms.get(data.id);
									pending_transforms.delete(data.id);
									data.error ? rej(new Error(data.error)) : res(data.result);
								}
							});
						});
					}

					// 3) wait for runtime
					await transform_readyPromise;

					// 4) fire off this transform
					const id = transform_nextId++;
					const resultP = new Promise((res, rej) => pending_transforms.set(id, { resolve: res, reject: rej }));
					transform_worker.postMessage({ id, xml, xsl, params });

					// 5) wait & parse
					const resultXml = await resultP;
					return xover.xml.createDocument(resultXml);
				}

				};
				xsltExtensionsReady = xsltReady ? xsltReady.then(extendXSLTProcessor) : extendXSLTProcessor();

				ProcessingInstruction.prototype.replaceBy = function (new_element) {
					if (new_element !== this) {
						this.parentNode.insertBefore(new_element, this);
						return ProcessingInstruction.remove.apply(this, arguments);
					} else {
						return this;
					}
				}

				Node.prototype.replace = function (new_node) {
					new_node = (new_node.documentElement || new_node)
					return this.parentNode && this.parentNode.replaceChild(new_node/*.cloneNode(true)*/, this) || new_node;
				}

				Attr.replace = Attr.replace || Attr.prototype.replace;
				Attr.prototype.replace = function (...args) {
					if (args[0] instanceof Attr) {
						return Attr.replace.apply(this, args)
					} else if (typeof (args[0]) == 'string' || args[0] instanceof RegExp) {
						this.value = this.value.replace(args[0], args[1])
						return this;
					}
				}

				const replaceContent = function (...nodes) {
					while (this.firstChild) {
						this.firstChild.remove();
					}
					if (nodes && nodes.length) {
						for (let node of nodes) {
							if (node.nodeType === Node.DOCUMENT_TYPE_NODE) {
								this.appendChild(node)
							}
						}
						try {
							this.append(...nodes.toArray().filter(node => ![/*Node.TEXT_NODE, */Node.DOCUMENT_TYPE_NODE].includes(node.nodeType)))
						} catch (e) {
							console.warn('XOver: could not replace document content', e);
						}
					}
				}
				Node.prototype.replaceContent = replaceContent;

				Document.prototype.replaceContent = function (...nodes) {
					replaceContent.apply(this, nodes.toArray().filter(node => ![Node.TEXT_NODE].includes(node.nodeType)))
				}

				if (typeof Node.prototype.replaceChildren !== 'function') {
					Node.prototype.replaceChildren = function (...nodes) {
						while (this.firstChild) {
							this.firstChild.remove();
						}
						if (nodes && nodes.length) {
							this.append(...nodes);
						}
					};
				}

				Element.clear = Element.clear || Element.prototype.clear;
				Element.prototype.clear = function () {
					this.replaceChildren()
				}

				Document.prototype.clear = Element.prototype.clear;

				Node.prototype.replaceBy = function (new_node) {
					let parent_node = this.parentNode;
					if (!parent_node) {
						return new_node
					}
					new_node = (new_node.documentElement || new_node);
					return this.parentNode.replaceChild(new_node.cloneNode(true), this);
				}

				Document.prototype.replaceBy = function (new_document) {
					if (new_document !== this) {
						while (this.firstChild) {
							this.removeChild(this.lastChild);
						}
						if (new_document.childNodes) {
							for (let node of new_document.childNodes) {
								if (node.nodeType === Node.DOCUMENT_TYPE_NODE) {
									this.appendChild(node)
								}
							}
							this.append(...new_document.childNodes.toArray().filter(node => ![3, 10].includes(node.nodeType)))
						}
					}
					return this;
				}

				Node.prototype.replaceChild = function (new_node, target, refresh = true) {
					new_node = (new_node.documentElement || new_node);
					let beforeEvent = new xover.listener.Event('beforeAppendTo', { target: this.parentElement, srcEvent: event }, this.parentElement);
					window.dispatchEvent(beforeEvent);
					if (beforeEvent.cancelBubble || beforeEvent.defaultPrevented) return;
					if ((this.ownerDocument || this) instanceof XMLDocument) {
						let store = this.store;
						//if ((xover.manifest.server || {}).login && !(xover.session.status == 'authorized')) {
						//    return;
						//}
						////refresh = (refresh ?? !!xover.stores.getActive()[this.ownerDocument.store.tag]);
						//this.ownerDocument.documentElement.setAttributeNS(xover.spaces["state"], 'state:refresh', 'true', refresh);
						let result = Element.replaceChild.apply(this, [new_node, target]);
						if (this.selectSingleNode(`//xsl:comment/text()[contains(.,'Session stylesheet')]`)) {
							/*Update of session variables*/
							let attribute = new_node;
							Object.values(xover.stores).map(store => {
								(store.documentElement || document.createElement("p")).setAttribute(attribute.getAttribute("name"), attribute.textContent.replace(/[\s]+$/, ''));
							});
						}
						//if (refresh && store) store.render()
					} else {
						Element.replaceChild.apply(this, [new_node, target]);
					}
					window.dispatchEvent(new xover.listener.Event('appendTo', { target: this.parentElement, srcEvent: event }, this.parentElement));
					return new_node;
				}

				Attr.prototype.remove = function (options = {}) {
					this.nil = true;
					if (!this.reactive || options.silent) {
						this.removing = true;
						if (this.namespaceURI) {
							return_value = Element.removeAttributeNS.call(this.parentNode, this.namespaceURI, this.localName)
						} else {
							return_value = Element.removeAttribute.call(this.parentNode, this.name)
						}
						return this;
					}
					let parentNode = this.parentNode;
					let ownerElement = this.ownerElement;
					if (ownerElement) {
						let return_value;
						let event_type = 'remove', node = this;
						this.oldValue = Attr.value.get.call(this);
						let matching_listeners; //= xover.listener.matches(node, event_type);
						if (this.namespaceURI) {
							return_value = Element.removeAttributeNS.call(this.parentNode, this.namespaceURI, this.localName)
						} else {
							return_value = Element.removeAttribute.call(this.parentNode, this.name)
						}
						let descriptor = Object.getPropertyDescriptor(this, 'parentNode') || { writable: true };
						if (!(this.parentNode) && (descriptor.hasOwnProperty("writable") ? descriptor.writable : true)) {
							Object.defineProperty(this, 'parentNode', { get: function () { return parentNode } }); //Si un elemento es borrado, pierde la referencia de ownerElement y parentNode, pero con esto recuperamos cuando menos la de parentNode. La de parentElement no la recuperamos para que de esa forma sepamos que es un elemento que está desconectado. Métodos como "closest" dejan de funcionar cuando el elemento ya fue borrado.
						}
						this.value = null;
						//window.dispatchEvent(new xover.listener.Event('remove', { listeners: matching_listeners }, this));
						return return_value;
					}
				}

				Element.prototype.getNamespaces = function () {
					return Object.fromEntries([this, ...this.querySelectorAll("*")].map(el => [...el.attributes].filter(attr => attr.namespaceURI === "http://www.w3.org/2000/xmlns/")).flat(Infinity).map(attr => [attr.localName, attr.value]));
				}

				//Element.insertBefore = Element.insertBefore || Element.prototype.insertBefore
				//Element.prototype.insertBefore = function (new_node, options = {}) {
				//    if ((this.ownerDocument || this) instanceof XMLDocument) {
				//        //if ((xover.manifest.server || {}).login && !(xover.session.status == 'authorized')) {
				//        //    return;
				//        //}
				//        Element.insertBefore.apply(this, arguments);
				//        if (this.selectSingleNode(`//xsl:comment/text()[contains(.,'Session stylesheet')]`)) {
				//            /*Update of session variables*/
				//            let attribute = new_node;
				//            Object.values(xover.stores).map(store => {
				//                (store.documentElement || document.createElement("p")).setAttribute(attribute.getAttribute("name"), attribute.textContent.replace(/[\s]+$/, ''));
				//            });
				//        }
				//        //if (this.ownerDocument.store) {
				//        //    this.ownerDocument.store.render();
				//        //}
				//        //window.dispatchEvent(new xover.listener.Event('change', { node: this }, this));
				//        //window.dispatchEvent(new xover.listener.Event('insert', { node: this }, this));
				//    } else {
				//        Element.insertBefore.apply(this, arguments);
				//    }
				//}

				Element.append = Element.append || Element.prototype.append
				Element.prototype.append = function (...args) {
					if (this.frozen) return this;
					if (!args.length) return;
					let options = {};
					if ((args[args.length - 1] || '').constructor === {}.constructor) {
						options = args.pop();
					}
					if (!this.reactive || options.silent) {
						try {
							Element.append.apply(this, args);
						} catch (e) {
							if (e.name == 'RangeError') {
								let array = args
								let chunkSize = 9999;
								let index = 0;
								while (index < array.length) {
									Element.append.apply(this, (array.slice(index, index + chunkSize)));
									index += chunkSize;
								}
							}
						}
						return args;
					}
					if (!(args.length)) return [];
					args.forEach(el => {
						let beforeEvent = new xover.listener.Event('beforeAppend', { target: this, args: args }, el);
						window.dispatchEvent(beforeEvent);
						if (beforeEvent.cancelBubble || beforeEvent.defaultPrevented) el.remove();
					})
					let beforeEvent = new xover.listener.Event('beforeAppendTo', { target: this, args: args, srcEvent: event }, this);
					window.dispatchEvent(beforeEvent);
					if (beforeEvent.cancelBubble || beforeEvent.defaultPrevented) return;
					Element.append.apply(this, args);
					if (!(this instanceof HTMLElement) && this.store) this.seed();
					return args;
				}

				Node.prototype.appendAfter = function (new_node) {
					return this.parentNode.insertBefore((new_node.documentElement || new_node), this.nextElementSibling);
				}

				Node.prototype.appendBefore = function (new_node) {
					return this.parentNode.insertBefore((new_node.documentElement || new_node), this);
				}

				Node.prototype.insertFirst = function (new_node) {
					let node = this;
					return node.insertBefore((new_node.documentElement || new_node), node.firstChild);
				}

				Node.prototype.insertAfter = function (new_node, reference_node) {
					let node = this;
					if (node && node.nextElementSibling) {
						return node.parentNode.insertBefore(new_node, node.nextElementSibling);
					} else {
						return (reference_node || (node || {}).parentNode).appendChild(new_node);
					}
				}

				Node.prototype.moveTo = function (target, position = 'child') {
					let source = this;
					switch (position) {
						case 'child':
							target.appendChild(source);
							break;
						case 'before':
							target.appendBefore(source)
							break;
						case 'after':
							target.appendAfter(source)
							break;
						default:
							throw (new Error('Invalid option'));
					}
				}

				Node.prototype.duplicate = function (...args) {
					let options = typeof (args[args.length - 1]) == 'object' && args.pop() || { seed: true }
					let times = typeof (args[args.length - 1]) == 'number' && args.pop() || 1
					if (times <= 0) return

					const ns = "http://panax.io/xover"
					const parent = this.parentNode
					if (!parent) return

					// Construye todos los clones en memoria
					const frag = this.ownerDocument.createDocumentFragment()
					const clones = new Array(times)
					for (let i = 0; i < times; i++) {
						let clone = this.cloneNode(true)
						if (options.seed && clone.hasAttributeNS(ns, "id")) {
							clone = clone.seed(true)
						}
						clones[i] = clone
						frag.appendChild(clone)
					}

					parent.insertBefore(frag, this.nextSibling)
					window.dispatchEvent(new xover.listener.Event('duplicate', { source: this, clones }), this)

					return clones[clones.length - 1]
				}

				Document.prototype.seed = function (...args) {
					this.documentElement && this.documentElement.seed.apply(this, args);
					return this;
				}

				Object.defineProperty(ShadowRoot.prototype, 'cloneNode', { //ShadowRoot are DocumentFragments that are not natively clonable. We added method to allow comparison with isEqualNode 
					value: function cloneNode(deep = false) {
						const fragment = document.createDocumentFragment();
						this.childNodes.forEach(node => {
							fragment.appendChild(node.cloneNode(deep));
						});
						return fragment;
					},
					writable: false,
					configurable: false,
					enumerable: false
				})

				Document.cloneNode = Document.cloneNode || Document.prototype.cloneNode;
				Document.prototype.cloneNode = function (...args) {
					let clone = Document.cloneNode.apply(this, args);
					for (let prop of ['url', 'storeKey', 'modifiedDate', 'lastModifiedDate']) {
						Object.defineProperty(clone, prop, {
							value: this[prop]
							, enumerable: false
							, configurable: true
							, writable: true
						})
					}
					clone.source = this.source;
					clone.store = this.store;
					clone.disconnected = true;
					return clone;
				}

				Attr.cloneNode = Attr.cloneNode || Attr.prototype.cloneNode;
				Attr.prototype.cloneNode = function (deep, ...args) {
					let clone = Attr.cloneNode.call(this, deep, ...args);
					if (deep && this.hasOwnProperty("source")) {
						this.formerParent = this.parentNode;
						clone.source = this.source;
					}
					return clone;
				}

				HTMLScriptElement.cloneNode = HTMLScriptElement.cloneNode || HTMLScriptElement.prototype.cloneNode;
				HTMLScriptElement.prototype.cloneNode = function (deep = false, options = { inert: false }) {
					if (!options.inert) return HTMLScriptElement.cloneNode.call(this, deep);
					let children = new DocumentFragment();
					const temp_doc = this.ownerDocument.cloneNode();
					const new_script = temp_doc.appendChild(HTMLScriptElement.cloneNode.call(this, deep));
					return new_script;
				}

				Element.cloneNode = Element.cloneNode || Element.prototype.cloneNode;
				Element.prototype.cloneNode = function (deep = false, options = { inert: false }) {
					let clone = Element.cloneNode.call(this, deep);
					if (!options.inert) return clone;
					clone.inert = options.inert;
					return clone;
				}

				Element.prototype.seed = function (reseed_or_config = {}, target_path = `descendant-or-self::*[not(@xo:id!="")]`) {
					////if (navigator.userAgent.indexOf("Safari") == -1) {
					////    this = xover.xml.transform(this, "xover/normalize_namespaces.xslt");
					////}
					////try {
					if (typeof (reseed_or_config) == 'boolean') {
						reseed_or_config = { reseed: reseed_or_config }
					}
					if (reseed_or_config["reseed"] == true) {
						this.selectNodes('.//@xo:id').remove()
					}
					//let observer = this.ownerDocument && this.ownerDocument.observer
					//let reconnect = !document.disconnected;
					//observer && observer.disconnect(0)
					this.selectNodes(target_path).filter(item => !item.hasAttribute('xo:id') && !item.hasAttributeNS(xover.spaces["xover"], 'id')).forEach(node => Element.setAttributeNS.call(node, xover.spaces["xo"], 'xo:id', (function (node) { return (reseed_or_config["prefix"] ? reseed_or_config["prefix"] + ':' : '') + `${node.nodeName}_${xover.cryptography.generateUUID()}`.replace(/[:-]/g, '_') })(node)));
					//reconnect && observer && observer.connect();
					////} catch (e) {
					////    this.selectNodes(`descendant-or-self::*[not(@xo:id!="")]`).setAttributeNS(xover.spaces["xo"], 'xo:id', (function () { return `${(this.nodeName}_${xover.cryptography.generateUUID()}`.replace(/[:-]/g, '_') }));
					////}
					return this;
				}

				//if (!Node.prototype.hasOwnProperty('clone')) {
				//    Object.defineProperty(Node.prototype, 'clone', {
				//        value: function (deep) {
				//            let cloned = this.cloneNode(deep);
				//            cloned.copyPropertiesFrom(this);
				//            return cloned;
				//        }
				//    })
				//}

				if (!Node.prototype.hasOwnProperty('copyPropertiesFrom')) {
					Object.defineProperty(Node.prototype, 'copyPropertiesFrom', {
						value: function (source) {
							//let target = this;
							//for (let prop in source.prototype) {
							//    let prop_desc = Object.getOwnPropertyDescriptor(target, prop) || { writable: true };
							//    if (prop_desc.writable) {
							//        Object.defineProperty(target, prop, {
							//            value: source[prop],
							//            writable: true, enumerable: true, configurable: false
							//        });
							//    }
							//}
							//if (Object.getPrototypeOf(source) instanceof this.constructor) {
							//    this.prototype.copyPropertiesFrom.apply(this, Object.getPrototypeOf(source.constructor))
							//}

							//for (let prop in current_source) {
							//    let source_desc = Object.getPropertyDescriptor(current_source, prop);
							//    let prop_desc = Object.getOwnPropertyDescriptor(target, prop) || source_desc && [source_desc.writable, source_desc.configurable, true].coalesce();
							//    if (source_desc && prop_desc) {
							//        Object.defineProperty(target, prop, {
							//            value: source[prop]
							//            , writable: [prop_desc.writable, source_desc.writable].coalesce()
							//            , enumerable: [prop_desc.enumerable, source_desc.enumerable].coalesce()
							//            , configurable: [prop_desc.configurable, source_desc.configurable].coalesce()
							//        });
							//    }
							//}

							let current_source = source;
							let target = this;

							for (let prop in current_source) {
								let prop_desc = Object.getPropertyDescriptor(current_source, prop);
								if (!prop_desc) {
									continue;
								} else if (prop_desc.value) {
									Object.defineProperty(this, prop, {
										value: function () { return current_source[prop].apply(current_source, arguments) }
										, enumerable: true, configurable: false
									});
								} else if (prop_desc.get) {
									Object.defineProperty(this, prop, {
										get: function () { return current_source[prop] }
										, enumerable: true, configurable: false
									});
								}
							}
							return target;
						}
					})
				}

				if (!Node.prototype.hasOwnProperty('transform')) {
					Object.defineProperty(Node.prototype, 'transform', {
						value: function (xsl_document, config = { async: false }) {
							const self = this;
							let async_mode = !!config.async;
							try {
								if (xsl_document instanceof Document && (!xsl_document.childNodes.length || xsl_document.single(`//xsl:include|xsl:import`))) {
									let ready = xsl_document.ready;
									return ready.then(() => self.transform(xsl_document));
								}
								if (xsl_document instanceof Promise) {
									return xsl_document.then((document) => self.transform(document));
								}
								if (typeof (xsl_document) == "string") {
									let xsl = xsl_document;
									if (xsl in xover.sources) {
										xsl_document = xover.sources[xsl];
									} else if (xsl in xover.sources.defaults) {
										xsl_document = xover.sources.defaults[xsl];
									} else {
										if (xover.browser.isIphone()) { //Probablemente esto tiene que cambiar
											return this.transform(xover.sources.load(xsl));
											//(async () => {
											//    xover.sources[xsl] = await xover.fetch.xml(xsl);
											//    xsl = xover.sources[xsl];
											//})();
										} else {
											xsl_document = xover.xml.createDocument(`                          
                <xsl:stylesheet version="1.0"                        
                    xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
                    <xsl:import href="${xsl}" />
                </xsl:stylesheet>`);
										}
									}
								}
								if (xsl_document && !((xsl_document.ownerDocument || xsl_document) instanceof XMLDocument)) {
									throw (new Error("Document must be a valid xml document."));
								};
								if (this.selectSingleNode('xsl:*') && !(xsl_document && xsl_document.selectSingleNode('xsl:*'))) {//Habilitamos opción para que un documento de transformación pueda recibir un documento para transformar (Proceso inverso)
									return (xsl_document || xover.xml.createDocument(`<xo:empty xo:id="empty" xmlns:xo="http://panax.io/xover"/>`).seed()).transform(this);
								}
								let xsl = xsl_document;
								let xml = this;
								let result = undefined;
								if (!xsl/* && ((arguments || {}).callee || {}).caller != Node.prototype.transform*/) {
									//return new Promise(async (resolve, reject) => {
									//    return resolve(self.transform(await xsl_document.source.fetch()));
									//})
									for (let stylesheet of xml.stylesheets || [this.attributes && this.attributes["xo-stylesheet"]]) {
										xml = xml.transform(stylesheet.document || stylesheet.href || stylesheet);
									}
									return xml;
								}
								let xsl_props = { target: Object.prototype.hasOwnProperty.call(config, 'target') ? config.target : xsl.target }
								xsl = xsl.cloneNode(true);
								for (let [prop, value] of Object.entries(xsl_props)) {
									xsl[prop] = value;
								}
								let high_priority_scripts = xsl.selectNodes(`//html:script[@fetchpriority="high"]`).map(script => script.modify(node => node.selectNodes(`descendant::xsl:*`).remove()));

								if (high_priority_scripts.length) {
									let apply_scripts = xover.dom.applyScripts(high_priority_scripts);
									for (let script of high_priority_scripts) {
										script.removeAttribute("fetchpriority")
									}
									return apply_scripts.then(() => self.transform(xsl, config)).catch(() => self.transform(xsl, config)); // TODO: explore if this can be replaced by finally 
								}
								let before_listeners = xover.listener.matches(xml, 'beforeTransform')
								let after_listeners = xover.listener.matches(xml, 'transform')
								//xml.disconnect();
								////if (!(xml && xsl)) {
								////    return xml;//false;
								////}
								if (!(typeof (xsl.selectSingleNode) != 'undefined' && xsl.selectSingleNode('xsl:*'))) {
									throw (new Error("XSL document is empty or invalid"));
								}
								let empty_node
								if (!xml.selectSingleNode("self::*|*|comment()") && xml.createComment) {
									empty_node = xml.appendChild(xml.createComment("empty"))
								}

								if (document.implementation && document.implementation.createDocument) {
									try {
										if (navigator.userAgent.indexOf("Firefox") != -1) {
											let invalid_node = xsl.selectSingleNode("//*[contains(@select,'namespace::')]");
											if (invalid_node) {
												console.warn('There is an unsupported xpath in then file');
											}
										}
										////if (navigator.userAgent.indexOf("iPhone") != -1 || xover.debug["xover.xml.consolidate"]) {
										////    xsl = xover.xml.consolidate(xsl); //Corregir casos cuando tiene apply-imports
										////}
										////let tag = xml.tag || `#${xsl.resource || ""}`;
										////xml.tag = tag;
										//xsl = xsl.cloneNode(true);
										xsl.processor = new XSLTProcessor();
										let xsltProcessor = xsl.processor;
										xml = instanceOf.call(xml, Document) ? xml.cloneNode(true) : xover.xml.createDocument(xml);
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'globalization:')]`)) {
											let param_name = param.getAttribute("name").split(/:/).pop()
											if (param.value != undefined) {
												let source = xover.sources[param.value];
												if (!(source.childNodes.length)) {
													let ready = source.ready;
													throw (ready);
												}
												let templates = source.selectNodes(`//data/@name`).map(name => xover.xml.createNode(`<xsl:template xmlns:xsl="http://www.w3.org/1999/XSL/Transform" mode="globalization:${param_name}" match="${name.value.indexOf('@') != -1 ? name.value.replace(/"/g, "&quot;") : `text()[.='${name.value}']|@*[.='${name.value}']|*[name()='${name.value}']`}"><xsl:text><![CDATA[${name.parentNode.selectFirst("value").textContent}]]></xsl:text></xsl:template>`));
												param.replaceWith(...templates)
											}
										};
										/*Once all dependencies are loaded. Then we can begin transforms*/
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'js:')][text()]`)) {
											try {
												xsltProcessor.setParameter(null, param.getAttribute("name"), eval(param.textContent))
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
												xsltProcessor.setParameter(null, param.getAttribute("name"), "")
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'session:')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												//if (!(param_name in xover.session)) xover.session[param_name] = [eval(`(${param.textContent !== '' ? param.textContent : undefined})`), ''].coalesce();
												let param_value = xover.session[param.getAttribute("name").split(/:/).pop()];
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'store-state:')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												//if (!(param_name in xover.state)) xover.state[param_name] = [eval(`(${param.textContent !== '' ? param.textContent : undefined})`), ''].coalesce();
												let param_value = this.store instanceof xover.Store && this.store.state[param_name] || undefined;/*, xover.site[param_name] removed to avoid unwanted behavior*/
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'store:')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												let param_value = !(this.store instanceof xover.Store) ? null : param_name.indexOf("-") != -1 ? eval(`(this.store.${param_name.replace(/-/g, '.')})`) : this.store[param_name];
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'state')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												let param_value = param_name.indexOf("-") != -1 ? eval(`(xover.site.state.${param_name.replace(/-/g, '.')})`) : xover.site.state[param_name];
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'site:')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												let param_value = param_name.indexOf("-") != -1 ? eval(`(xover.site.${param_name.replace(/-/g, '.')})`) : xover.site[param_name];
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'document:')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												let param_value = eval(`(this.${param_name.replace(/-/g, '.')})`)
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												Promise.reject(e);
											}
										};
										for (let param of xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'meta:')]`)) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												let param_value = xover.site[prefix][param_name];
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												if (e instanceof ReferenceError || e instanceof SyntaxError) {
													param_value = param.textContent
													//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												} else {
													Promise.reject(e);
												}
											}
										};
										const searchParamNodes = xsl.selectNodes(`//xsl:stylesheet/xsl:param[starts-with(@name,'searchParams:')]`);
										const searchParams = searchParamNodes.length && SearchParams.forDocument(this.ownerDocument || this);
										for (let param of searchParamNodes) {
											try {
												let [prefix, param_name] = param.getAttribute("name").split(/:/);
												let param_value = searchParams.get(param_name);
												if (!searchParams.has(param_name)) {
													if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
														param_value = eval(`\`${param.value}\``)
													}
												}
												if (param_value != undefined) {
													xml.documentElement && xml.documentElement.setAttribute(`${prefix}:${param_name}`, param_value);
													xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
												}
											} catch (e) {
												if (e instanceof ReferenceError || e instanceof SyntaxError) {
													param_value = param.textContent
													//xsltProcessor.setParameter(null, param.getAttribute("name"), "")
												} else {
													Promise.reject(e);
												}
											}
										};
										for (let param_name of xsl.selectNodes(`//xsl:stylesheet/xsl:param/@name[not(contains(.,':'))]`)) {
											let context = this.target;
											let target = this.target;
											let srcElement = this.target;
											let param = param_name.parentNode;
											let param_value = this.target instanceof Element && this.target.getAttribute(param_name);
											if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
												param_value = eval(`\`${param.value}\``)
											}
											if (param_value != undefined) {
												xsltProcessor.setParameter(null, param.getAttribute("name"), param_value);
											}
										}

										////if (!xml.documentElement) {
										////    xml.appendChild(xover.xml.createDocument(`<xo:empty xo:id="empty" xmlns:xo="http://panax.io/xover"/>`).documentElement)
										////}
										let timer_id = `${xsl.resource || "Transform"}-${Date.now()}`;
										performance.mark(`${timer_id} - Transform start`);
										if (xover.session.debug || xsl.selectSingleNode('//xsl:param[@name="debug:timer" and text()="true"]')) {
											console.time(timer_id);
										}

										function initCustomComponents() {
											let customComponents = this && Object.keys(xover.components).length && this.querySelectorAll(Object.keys(xover.components).join(",")) || [];
											if (!customComponents.length) return;
											customComponents.forEach(component => customElements.upgrade(component));
										}
										if (!instanceOf.call(xml.firstElementChild, HTMLElement, SVGElement) && instanceOf.call((xml.documentElement || xml), Element)) {
											Element.setAttributeNS.call((xml.documentElement || xml), 'http://panax.io/state/environment', "env:store", (this.tag || '').split(/\?/)[0]);
											Element.setAttributeNS.call((xml.documentElement || xml), 'http://panax.io/state/environment', "env:stylesheet", xsl.resource);
											for (let [prefix, prop] of [...xml.documentElement.attributes].map(attr => [attr.prefix, attr.localName]).concat(xsl.selectNodes(`//xsl:param[contains(@name,':')]/@name`).map(param => param.value).distinct().map(param => param.split(":", 2))).filter(([prefix, name]) => prefix in xover && name in xover[prefix])) {
												xml.firstElementChild.setAttributeNS(xover.spaces[prefix], prop, xover[prefix][prop]);
											}
										}
										window.dispatchEvent(new xover.listener.Event('beforeTransform', { source: this, original: this, node: this, store: xml.store, listeners: before_listeners, document: xml instanceof Document && xml || xml.ownerDocument, stylesheet: xsl }, xml));
										const regex = /key\('([^']+)',\s*'([^']+)'\)(\s*\|)?/g;
										for (let match of xsl.selectNodes(`//xsl:template/@match[contains(.,"key(")]`) || []) {
											for (const [fullmatch, name, value, separator = ''] of match.value.matchAll(regex)) {
												let new_value = xsl.selectNodes(`//xsl:key[@name="${name}"][starts-with(@use,"'${value}'")]/@match`).join("|");
												new_value = new_value ? new_value + separator : new_value;
												match.value = match.value.replace(
													fullmatch,
													new_value
												);
												if (!match.value) match.parentNode.remove()
											}
										}
										xsltProcessor.importStylesheet(xsl);
										try {
											if (async_mode && typeof (xsltProcessor.asyncTransform) == 'function') {
												return xsltProcessor.asyncTransform(xml, xsl).catch(e => {
													console.error(e)
													return self.transform(xsl, { async: false })
												})
											}
										} catch (e) {
											console.error(e)
										}
										if (xsl.documentElement.getAttribute("xmlns") && !(xsl.selectSingleNode('//xsl:output[@method="html"][@standalone="yes"]|//xsl:template//html:body')) /*xover.browser.isIOS()*/) {// && ((result || {}).documentElement || {}).namespaceURI == "http://www.w3.org/1999/xhtml" ) {
											//use <xsl:output method="xml"/> to avoid html rules (like embedding invalid items or duplicating <br>) //TODO: Analyze combinations
											//if (!xsl.single(`/xsl:*/xsl:output`)) {
											//    const output = xsl.createElementNS("http://www.w3.org/1999/XSL/Transform", "xsl:output");
											//    output.setAttribute("method", "xml");
											//    xsl.documentElement.prepend(output);
											//}
											let transformed = xsltProcessor.transformToFragment(xml, document);
											let newDoc;
											if (transformed) {
												initCustomComponents.call(transformed);
												if (transformed && (transformed.children.length > 1 || transformed.childNodes.length > 0 && !transformed.firstElementChild)) {
													newDoc = transformed;
												} else if (transformed) {
													newDoc = window.document.cloneNode();//window.document.cloneNode()//document.implementation.createDocument("http://www.w3.org/XML/1998/namespace", "", null);//
													newDoc.disconnected = true;
													newDoc.replaceContent(...(transformed.firstChild ? transformed.childNodes : [new Comment("ack:empty")]));
												}
											}
											result = newDoc;
										}
										if (result == null) {
											xsl.selectNodes('//xsl:output[@method="html"]').remove()
											result = xsltProcessor.transformToDocument(xml);
											result && initCustomComponents.call(result);
										}
										result && [...result.children].map(el => el instanceof HTMLElement && el.selectNodes('//@*[starts-with(., "`") and substring(., string-length(.))="`"]').map(val => { try { val.value = eval(val.value.replace(/\$\{\}/g, '')) } catch (e) { console.log(e) } }));
										if (!(result && result.documentElement) && !xml.documentElement) {
											if (xover.session.debug) {
												xml.appendChild(xover.xml.createNode(`<xo:empty xo:id="empty" xmlns:xo="http://panax.io/xover"/>`).seed())
												return Promise.reject(xml.transform("empty.xslt"));
											}
											return Promise.reject(top.document.createComment("ack:empty"));
										} else if (result && result.documentElement && this.target instanceof Element) {
											for (let param_name of xsl.selectNodes(`//xsl:stylesheet/xsl:param/@name[not(contains(.,':'))]`)) {
												let target = this.target;
												let param = param_name.parentNode;
												let param_value = target.getAttribute(param_name);
												if (param_value == undefined && /^\$\{([\S\s]+)\}$/.test(param.value)) {
													param_value = eval(`\`${param.value}\``)
												}
												if (param_value !== undefined && !result.documentElement.hasAttribute(param_name)) {
													result.documentElement.setAttribute(param.getAttribute("name"), param_value);
												}
											}
										}
										if ((xover.session.debug || {})["transform"] || xsl.selectSingleNode('//xsl:param[@name="debug:timer" and text()="true"]')) {
											console.timeEnd(timer_id);
										}
										empty_node && empty_node.remove()
										performance.mark(`${timer_id} - Transform end`);
									} catch (response) {
										if (response instanceof Promise) {
											return response.then(() => self.transform(xsl, config)).catch(e => {
												if (e.status == 404) {
													//source.append(document.createComment("ack:empty"))
													return self.transform(xsl, config);
												} else {
													throw (e)
												}
											})
										} else {
											return Promise.reject(response)
										}
										//let default_document = xover.sources.defaults[(xsl.selectSingleNode("//xsl:import") || document.createElement('p')).getAttribute("href")];
										//if (default_document /*&& arguments.callee.caller != xover.xml.transform*/) {
										//    result = xml.transform(default_document);
										//} else if (!xml.documentElement) {
										//    return xml;
										//} else {
										//    console.error("xover.xml.transform: " + (e.message || e.name || e)); //TODO: No está entrando en esta parte, por ejemplo cuando hay un error 404. net::ERR_ABORTED 404 (Not Found)
										//    return xml;
										//}
									}
									if (!result) {
										if (this.documentElement instanceof HTMLElement) return new Comment("ack:empty");
										if (/*((arguments || {}).callee || {}).caller != xover.xml.transform && */xsl.selectSingleNode('//xsl:import[@href="login.xslt"]')) {
											result = xml.transform(xover.sources.defaults["login.xslt"]);
										} else if (/*((arguments || {}).callee || {}).caller != xover.xml.transform && */xsl.selectSingleNode('//xsl:import[@href="shell.xslt"]')) {
											result = xml.transform(xover.sources.defaults["shell.xslt"]);
										} else if (!xml.documentElement) {
											return xml;
										} else {
											for (let misplaced of xsl.documentElement.selectNodes(`//*[name()="xsl:attribute"]`).filter(attr => attr.previousElementSibling && attr.previousElementSibling.namespaceURI !== 'http://www.w3.org/1999/XSL/Transform')) {
												console.error(`Misplaced xsl:attribute`, { misplaced, xsl, xml })
											}
											if (!xsl.selectFirst(`*[@debug:tested="true"]`) && xsl.documentElement.selectFirst(`//xsl:template/xsl:attribute[@name="xo-debug"]|//xsl:template//xsl:comment|//xsl:attribute/preceding-sibling::text()[normalize-space(.)!='']`)) {
												let cleanedup_xsl = xsl.cloneNode(true);
												if (xsl.documentElement.selectFirst(`//xsl:template/xsl:attribute[@name="xo-debug"]|//xsl:template//xsl:comment|//xsl:attribute/preceding-sibling::text()[normalize-space(.)!='']`)) {
													let test_xsl = xsl.cloneNode(true);
													test_xsl.selectNodes(`//xsl:template/xsl:attribute[@name="xo-debug"]|//xsl:template//xsl:comment|//xsl:attribute/preceding-sibling::text()[normalize-space(.)!='']`).remove()
													if (xml.transform(test_xsl)) {
														cleanedup_xsl.documentElement.setAttribute("debug:tested", true);
													}
												}
												let removed = cleanedup_xsl.documentElement.selectFirst(`//xsl:template/xsl:attribute[@name="xo-debug"]|//xsl:template//xsl:comment|//xsl:attribute/preceding-sibling::text()[normalize-space(.)!='']`)
												console.log(`${removed.ownerDocument.href}: Removed nodes from transformation`, removed)
												let template = removed.parentNode.cloneNode(true);
												removed.remove();
												result = xml.transform(cleanedup_xsl)
												if (cleanedup_xsl.documentElement.selectFirst(`//xsl:template/xsl:attribute[@name="xo-debug"][1]`)) {
													console.debug('XOver: xo-debug marker found during transformation recovery');
												}
												return result;
											} else {
												console.error(xover.messages.transform_exception || "There must be a problem with the transformation file. A misplaced attribute, maybe?", { xsl, xml }); //Podría ser un atributo generado en un lugar prohibido. Se puede enviar al servidor y aplicar ahí la transformación //TODO: Hacer una transformación del XSLT para identificar los problemas comúnes.
												result = new Text();
											}
										}
									}
									else if (typeof (result.selectSingleNode) == "undefined" && result.documentElement) {
										result = xover.xml.createDocument(result.documentElement);
									}
									[...typeof (result.querySelectorAll) == 'function' && result.querySelectorAll('parsererror div') || []].map(message => {
										if (String(message.textContent).match(/prefix|prefijo/)) {
											let prefix = (message.textContent).match(/(?:prefix|prefijo)\s+([^\s]+\b)/).pop();
											if (!xover.spaces[prefix]) {
												let message = xover.data.createMessage(message.textContent.match("(error [^:]+):(.+)").pop());
												xml.documentElement.appendChild(message.documentElement);
												return xml;
											}
											(xml.documentElement || xml).setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns:" + prefix, xover.spaces[prefix]);
											result = xml.transform(xsl, config);
											return result;
										} else if (String(message.textContent).match(/Extra content at the end of the document/)) {
											message.remove();
										} else if (String(message.textContent).match(/Document is empty/)) {
											if (xsl.documentElement.selectNodes('xsl:template').length == 1 && xsl.documentElement.selectNodes('xsl:template[not(*) and text()]')) {
												message.textContent = `Template can't return text without a wrapper`
											}
										}
									});
								}
								if (result.nodeType === Node.ELEMENT_NODE && !(result.firstChild)) {
									result.append(window.document.createComment("ack:no-content"))
								}
								try {
									//if (((arguments || {}).callee || {}).caller != xover.xml.transform) {
									window.dispatchEvent(new xover.listener.Event('transform', { source: this, original: this, stylesheet: xsl, xsl, tag: tag, result, transformed: result, listeners: after_listeners }, xml));
									//}
								} catch (e) { }
								return result
							} catch (ready) { //TODO: Check if this should be replaced catch block above
								ready && typeof (ready.then) == 'function' && ready.then(() => self.transform(xsl, config)).catch(e => {
									if (e.status == 404) {
										return self.transform(xsl, config);
									} else {
										throw (e)
									}
								})
							}
						},
						writable: false, enumerable: false, configurable: false
					});
				}

				//xover.listener.on(`beforeTransform`, function ({ document }) {
				//    document.seed({ prefix: 'context' })
				//})

				//if (!XMLDocument.prototype.hasOwnProperty('tag')) {
				//    Object.defineProperty(XMLDocument.prototype, 'tag', {
				//        get: function () {
				//            return this.store && this.store.tag || "";//xover.stores.active.tag;
				//        }
				//    });
				//}

				xover.manager = {};
				xover.manager.render = new Map();
				xover.manager.replace = new Map();
				xover.manager.stoped = new Map();
				xover.manager.delay = new Map();

				let section_renderer_handler = async function () {
					await xover.ready;
					let render_store;
					xover.manager.render.set(this, xover.manager.render.get(this) || xover.delay(1).then(async () => {
						const target = this; //TODO: Revisar si esta lógica va aquí o en el render/combine
						// Mutations can discover a child section while its enclosing section is
						// still combining.  Do not let that child reserve or transplant nodes
						// from an intermediate ancestor tree.
						const ancestor_renders = this.selectNodes(`ancestor::*[@xo-stylesheet or @xo-source or @xo-store or @xo-scope]`)
							.map(ancestor => {
								const store_manager = ancestor.store && ancestor.store.render && ancestor.store.render.manager;
								return xover.manager.render.get(ancestor)
									|| store_manager && (store_manager.get(ancestor) || store_manager.get(ancestor.store));
							})
							.filter(Boolean);
						if (ancestor_renders.length) await Promise.allSettled(ancestor_renders);
						if (!this.isConnected) return this;
						if (!this.checkVisibility() && this.getAttribute("shadowrootmode") != "composed") return;
						//if (!this.ownerDocument.contains(this)) return;
						if (!(this.hasAttribute("xo-stylesheet") || this.hasAttribute("xo-source"))) return true;
						let source_attr = this.getAttributeNode("xo-stylesheet") || this.getAttributeNode("xo-source");
						render_store = await this.store;
						let store = render_store || this.ownerDocument.createComment("ack:no-scope");
						let source = source_attr && xover.sources[source_attr.value] || store;
						store && await store.ready;
						source && await source.ready;
						let source_document = source && (source.document || source) || this.ownerDocument.createComment("ack:empty");
						//source_document = source_document.ownerDocument || source_document;
						if (this.selectNodes(`ancestor::*[@xo-stylesheet or @xo-source or @xo-scope]`).some(ancestor => {
							let ancestor_source = ancestor.getAttributeNode("xo-stylesheet") || ancestor.getAttributeNode("xo-source");
							return ancestor_source?.source == source?.source && (ancestor.store == store || ancestor.scope == store || ancestor.source == store);
						})) {
							console.warn(`A recursion was prevented`, this)
							return Promise.resolve(this)
						}

						let do_render = true;
						let stop_condition = this.getAttribute("xo-stop");
						let stop;
						if (stop_condition) {
							if (xover.manager.stoped.get(this)) {
								this.removeAttribute("xo-schedule");
								this.removeAttribute("xo-stop");
								xover.manager.stoped.delete(this);
								return this
							}
							this.stop = this.stop || xover.waitFor.call(this, stop_condition);
						}
						let suspense_condition = this.getAttribute("xo-suspense");
						if (suspense_condition) {
							do_render = suspense_condition && await xover.waitFor.call(this, suspense_condition);
							if (do_render) {
								this.removeAttribute("xo-suspense")
							}
						}
						if (do_render) {
							let source_element = source_document && (
								source_document.documentElement
								|| source_document.firstElementChild
								|| source_document.nodeType === Node.ELEMENT_NODE && source_document
							);
							let source_is_xsl = source_element && source_element.namespaceURI === xover.spaces["xsl"];
							let source_has_stylesheets = source_document && source_document.stylesheets && source_document.stylesheets.length
								|| store && store.stylesheets && store.stylesheets.length;
							let source_is_html = source_element && (
								instanceOf.call(source_element, HTMLElement, SVGElement)
								|| source_element.namespaceURI === xover.spaces.xhtml
							);
							let combine_source = source_document && (
								source_attr && source_attr.name === "xo-source" && !source_is_xsl && !source_has_stylesheets
								|| source_is_html
							);
							if (combine_source) {
								let result = await xover.dom.combine(target, source_document.cloneNode(true)); //TODO: Revisar si esta lógica va aquí o en el render/combine
								if (source_is_html) {
									// HTML has no XML store context. xo-store on its invocation is consumed.
									result.removeAttribute && result.removeAttribute("xo-store");
								} else if (!target.hasAttribute("xo-store") && target.localName !== "code") {
									// A source-only XML section without transformations is a one-shot
									// materialization, not a persistent rendered section.
									result.setAttribute && result.setAttribute("xo-store", "");
									result.removeAttribute && result.removeAttribute("xo-source");
								}
								result.stop = target.stop;
							} else if (store && typeof (store.render) == 'function') {
								let result = await store.render({ target });
								result.stop = target.stop;
							} else {
								//do nothing
							}
						}
						for (let suspense_node of [target.matches("[xo-schedule],[xo-suspense]") && target, ...target.querySelectorAll("[xo-schedule],[xo-suspense]")]) {
							let xo_schedule = target.getAttributeNode("xo-schedule");
							if (suspense_node === target && xo_schedule) {
								if (isNumber(xo_schedule.value)) {
									await xover.delay(xo_schedule.value)
								} else {
									await xover.waitFor.call(target, suspense_node.getAttribute("xo-schedule"));
								}
							}
							target.stop && target.stop.then(result => xover.manager.stoped.set(target, result)).finally(() => delete target.stop)
							xover.delay(1).then(() => typeof (suspense_node.render) == 'function' && suspense_node.render())
						}
						return Promise.resolve(this)
					}).catch((e) => {
						return Promise.reject(e)
					}).finally(async () => {
						xover.manager.render.delete(this);
						// A navigation may have requested this section while its previous render was still running.
						if (render_store && this.isConnected && this.matches('[xo-source="active"],[xo-store="active"]') && this.store !== render_store) {
							void this.render();
						}
					}));
					return xover.manager.render.get(this);
				}

				if (!Node.prototype.hasOwnProperty('getClosestScroller')) {
					Object.defineProperty(Node.prototype, 'getClosestScroller', {
						value: function () {
							/* try if this method is better: let _getComputedStyle = getComputedStyle(element),
	overflow = _getComputedStyle.overflow,
	overflowX = _getComputedStyle.overflowX,
	overflowY = _getComputedStyle.overflowY;
	 
	return /auto|scroll|overlay|hidden/.test(overflow + overflowY + overflowX); */
							if (this.scrollHeight > this.clientHeight && (this.scrollTop || this.scrollLeft)) {
								return this;
							} else {
								const parentElement = this.parentElement;
								if (!(parentElement instanceof HTMLElement)) return null;
								return parentElement.getClosestScroller();
							}
						}
					});
				}

				if (!Node.prototype.hasOwnProperty('scrollPosition')) {
					Object.defineProperty(Node.prototype, 'scrollPosition', {
						get: function () {
							scrollParent = this.getClosestScroller();
							if (!scrollParent) return null;
							let coordinates =
							{
								x: (scrollParent.pageXOffset !== undefined ? scrollParent.pageXOffset : scrollParent.scrollLeft),
								y: (scrollParent.pageYOffset !== undefined ? scrollParent.pageYOffset : scrollParent.scrollTop),
								target: scrollParent
							}
							return coordinates;
						},
						set: function (coordinates) {
							scrollParent = this.getClosestScroller();
							if (!scrollParent) return null;
							scrollParent.scrollTo && scrollParent.scrollTo(coordinates);
						}
					});
				}

				if (!HTMLElement.prototype.hasOwnProperty('toXML')) {
					Object.defineProperty(HTMLElement.prototype, 'toXML', {
						value: function () {
							return xover.xml.fromHTML(this)
						}
					});
				}

				if (!HTMLElement.prototype.hasOwnProperty('render')) {
					Object.defineProperty(HTMLElement.prototype, 'render', {
						value: section_renderer_handler
					});
				}

				if (!SVGElement.prototype.hasOwnProperty('render')) {
					Object.defineProperty(SVGElement.prototype, 'render', {
						value: section_renderer_handler
					});
				}

				if (!HTMLDocument.prototype.hasOwnProperty('render')) {
					Object.defineProperty(HTMLDocument.prototype, 'render', {
						value: function () {
							xover.dom.createDialog(this)
						}
					});
				}

				if (!DocumentFragment.prototype.hasOwnProperty('render')) {
					Object.defineProperty(DocumentFragment.prototype, 'render', {
						value: function () {
							xover.dom.createDialog(this)
						}
					});
				}

				History.pushState = History.pushState || Object.getOwnPropertyDescriptor(History.prototype, 'pushState');
				Object.defineProperty(History.prototype, 'pushState', {
					value: function (...args) {
						let current = this.state || {};
						let before = new xover.listener.Event('beforePushstate', { state: args[0], current }, this)
						window.dispatchEvent(before);
						if (before.cancelBubble || before.defaultPrevented) return;
						let response = History.pushState.value.apply(this, [JSON.parse(JSON.stringify(args[0])), args[1], args[2]]);
						window.dispatchEvent(new xover.listener.Event('pushstate', { state: args[0], old: current }, this));
						return response;
					}
				});

				if (!Location.prototype.hasOwnProperty('tag')) {
					Object.defineProperty(Location.prototype, 'tag', {
						get: function () {
							return '#' + xover.URL(this.hash.replace(/^#/, '')).pathname.replace(/^\//, '')
						}
					});
				}

				if (!Document.prototype.hasOwnProperty('tag')) {
					let prop = 'tag';
					Object.defineProperty(Document.prototype, prop, {
						get: function () {
							if (!Object.hasOwnProperty(this, prop)) {
								return this.hash;
							}
							return this[prop];
						},
						set: function (input) {
							Object.defineProperty(this, prop, {
								value: input
								, writable: true
							})
						}
					})
				}

				if (!XMLDocument.prototype.hasOwnProperty('save')) {
					Object.defineProperty(XMLDocument.prototype, 'save', {
						value: async function () {
							if (this.href) {
								xover.storehouse.write('sources', this.pathname, this);
							} else {
								console.warn("File can't be saved on storehouse if lacks of href property")
							}
						},
						writable: false, enumerable: false, configurable: false
					})
				}

				if (!XMLDocument.prototype.hasOwnProperty('render')) {
					Object.defineProperty(XMLDocument.prototype, 'render', {
						value: async function (target = []) {
							let self = this.document || this;
							let context = target && target.constructor === Object ? target : { target };
							target = context.target || [];
							await this.ready;
							let sentinels = [...this.childNodes]
								.filter(node => node instanceof Comment && node.sentinel);

							if (sentinels.length) {
								let renders = sentinels.map(comment => {
									let sentinel = comment.sentinel;

									if (typeof sentinel === 'function') {
										return sentinel.call(comment, {
											comment,
											document: this,
											source: this.source,
											target
										});
									}

									if (sentinel instanceof Document && typeof sentinel.render === 'function') {
										return sentinel.render();
									}

									if (sentinel && typeof sentinel.render === 'function') {
										return sentinel.render();
									}

									return null;
								}).filter(Boolean);

								if (renders.length) {
									return Promise.all(renders).then(results => results.flat());
								}
							}
							let source = this.source;
							let stylesheets = context.document || context.href
								? [{ ...context, target: context.target }]
								: target instanceof Array && target || target && [target] || [...this.stylesheets];
							stylesheets.filter(item => instanceOf.call(item, ProcessingInstruction)).map(stylesheet => stylesheet.data).map(data => {
								let json = xover.json.fromAttributes(data);
								if (instanceOf.call(target, HTMLElement)) {
									json.target = target;
								}
								return json
							})

							let targets = [];
							if (this.selectSingleNode('xsl:*')) {//Habilitamos opción para que un documento de transformación pueda recibir un documento para transformar (Proceso inverso)
								if (!stylesheets.length) {
									stylesheets.push({})
								}
								for (let stylesheet of stylesheets) {
									let document = stylesheet["document"] || stylesheet["srcElement"] || stylesheet["target"] || xover.sources["#"] || "";
									document = document instanceof Document ? document : xover.xml.createDocument(document || window.document.createComment("ack:no-content"));
									stylesheet["type"] = 'text/xsl'
									stylesheet["href"] = stylesheet["href"] || this.href;
									stylesheet["document"] = stylesheet["document"] || this;
									stylesheet["target"] = stylesheet["target"] || document.querySelector(`[xo-source="${stylesheet["document"] && stylesheet["document"].tag /*|| options["document"] || tag*/}"]`);
									stylesheet["store"] = stylesheet["store"] || this.store;
									targets.push(document.render([stylesheet]));
								}
								targets = await Promise.all(targets).then(target => target);
								return Promise.resolve(targets.flat());
							}
							let scope = (this.nodeType === Node.ELEMENT_NODE && [xover.spaces["html"], xover.spaces["svg"]].includes(this.namespaceURI)) ? this : this.document || this.ownerDocument || this;
							const render_scope = scope.nodeType === Node.DOCUMENT_NODE ? scope.documentElement : scope;
							let data = instanceOf.call(this, xover.Store, xover.Source) ? this.document.cloneNode(true) : this.nodeType === Node.DOCUMENT_NODE ? this.cloneNode(true) : this;
							stylesheets = stylesheets.length && stylesheets || this.stylesheets;
							if (!stylesheets.length) stylesheets = [{}];
							//let self_stylesheets = this.stylesheets.map(stylesheet => Object.fromEntries(Object.entries(xover.json.fromAttributes(stylesheet.data)))).filter(stylesheet => stylesheet.target == 'self');
							//stylesheets = self_stylesheets.concat(stylesheets);
							stylesheets.forEach(stylesheet => {
								const document = stylesheet instanceof XMLDocument && stylesheet || stylesheet.document || stylesheet instanceof ProcessingInstruction && stylesheet.document || stylesheet.href && xover.sources[stylesheet.href];
								if (!stylesheet.store) {
									Object.defineProperty(stylesheet, 'store', { value: self.store || self, configurable: false, enumerable: false, writable: false });
								}
								return stylesheet.document = document;
							});
							for (const stylesheet of stylesheets) {
								if (stylesheet.assert && !data.selectFirst(stylesheet.assert)) {
									continue;
								}
								const xsl = stylesheet.document;
								//if (xsl instanceof Document && xsl.selectSingleNode('xsl:*')) {
								//    xsl.href = xsl.href || ""
								//}
								let store = stylesheet.store instanceof xover.Store && stylesheet.store || typeof (stylesheet.store) == 'string' && xover.stores[stylesheet.store] || stylesheet.store || xover.stores.active.document == self && xover.stores.active || null;
								let configured_target = stylesheet.target || source && (source.settings.target || (xover.manifest.getSettings(source, 'target') || [])[0]);
								let stylesheet_target = stylesheet && stylesheet.nodeType === Node.ELEMENT_NODE ? stylesheet
									: configured_target && configured_target.nodeType === Node.ELEMENT_NODE ? configured_target
										: typeof (configured_target) === 'string' && configured_target || 'body';
								let target = stylesheet_target && stylesheet_target.nodeType === Node.ELEMENT_NODE ? stylesheet_target : null;
								const isCurrentStore = () => !(stylesheet.activeView || stylesheet.activeSection) || xover.stores.active === store;
								if (!isCurrentStore()) continue;

								if ((xsl || {}).nodeType === Node.DOCUMENT_NODE) { //TODO: Is there any chance that xsl is not a document?
									await xsl.ready;
									if (!xsl.selectFirst(`/*/comment()[.='ack:optimized']`)) {
										const keys = xsl.selectNodes(`//xsl:key/@name`);
										const referencers = !keys.length ? [] : xsl.selectNodes(`//xsl:template//@*[name()='select' or name()='match' or name()='test']|//xsl:template//html:*/@*`).map(node => node.value);
										keys.filter(key => !referencers.find(name => name.indexOf(`key('${key.value}'`) !== -1)).forEach(key => key.parentNode.replaceWith(new Comment(`ack:removed: ${key.parentNode.nodeName} '${key}'`)));

										//xsl.selectNodes(`//xsl:key/@name`).filter(key => !xsl.selectFirst(`//xsl:template//@*[name()='select' or name()='match' or name()='test'][contains(.,"key('${key.value}'")]|//xsl:template//html:*/@*[contains(.,"key('${key.value}'")]`)).forEach(key => key.parentNode.replaceWith(new Comment(`ack:removed: ${key.parentNode.nodeName} '${key}'`)));
										(xsl.documentElement || xsl.createElement("p")).prepend(new Comment("ack:optimized"))
									}
								}/* else if (!instanceOf.call(data.firstElementChild, HTMLElement, SVGElement)) {
                  targets.push(new Text(`${data}`));
                  continue;
                }*/
								let url = this.url;
								let store_tag = (store ? store.tag : (this.store || {}).tag) || '';
								let source_tag = (source || {}).tag || '';
								let tag = store_tag && source_tag && `${store_tag}::${source_tag}` || store_tag || source_tag;
								let action = stylesheet.action;// || !stylesheet.target && "append";
								if (typeof stylesheet_target === 'string') {
									let dependencies = [...new Set([...stylesheet_target.matchAll(/@(#[-\w]+)/g)].map(match => match[1]))];
									let get_dependency_selector = function (dependency) {
										dependency = CSS.escape(dependency);
										return `:is([xo-source="${dependency}"],[xo-store="${dependency}"])`;
									}
									let selector = stylesheet_target.replace(/@(#[-\w]+)/g, (match, dependency) => get_dependency_selector(dependency));

									target = document.querySelector(selector);
									if (!target && (dependencies.length || configured_target)) {
										const controller = new AbortController();
										const waiting = xover.waitFor.call(self, { selector, root: document, signal: controller.signal });
										try {
											// Register the wait before a dependency can insert its target.
											const renders = dependencies.filter(dependency => !document.querySelector(get_dependency_selector(dependency))).map(async dependency => {
												const dependency_store = xover.stores[dependency];
												// A source can name its own invocation inside the parent target.
												if (dependency_store.document === self) return;
												return dependency_store.render();
											});
											// The target may exist while the shell's own sections are still loading.
											target = await Promise.race([waiting, Promise.all(renders).then(() => waiting)]);
										} catch (error) {
											controller.abort(error);
											throw error;
										}
									}
								}

								//let target = instanceOf.call(stylesheet_target, HTMLElement, SVGElement) && stylesheet_target || document.querySelector(stylesheet_target);
								//if (typeof (stylesheet_target) == 'string') {
								//    let dependencies = typeof (stylesheet_target) == 'string' && [...stylesheet_target.matchAll(new RegExp(`\\[xo-source=('|")([^\\1\\]]+)\\1\\]`, 'g'))].reduce((arr, curr) => { arr.push(curr[2]); return arr }, []).filter(source => !(source == tag || document.querySelector(`[xo-source="${tag}"]`)));
								//    for (let dependency of dependencies || []) {
								//            if (stylesheet_target == 'self') {
								//                let result, i = 0;
								//                while (i < 20 && (!result || stylesheet.assert && data.selectFirst(stylesheet.assert) && xover.xml.getDifferences(result, data).length)) {
								//                    data = result || data;
								//                    result = data.transform(xsl, config);
								//                    ++i;
								//                }
								//                data = result || data;
								//                continue;
								//            }/* else {
								//                continue;
								//            }*/
								//        //let dependency_promises = dependencies.map(parent_tag => parent_tag != tag && xover.stores[parent_tag] || undefined).filter(store => store).map(store => store.render());
								//        let scope = xover.sources[dependency];
								//        let dependency_sections = await Promise.all(await scope.render());
								//        let parent_section = dependency_sections.pop();
								//        debugger
								//        target = parent_section.querySelector(stylesheet_target.replace(`[xo-source="${dependency}"]`, '')) || stylesheet_target
								//        debugger
								//    }
								//}

								//target = instanceOf.call(target, HTMLElement, SVGElement) && (tag && target.queryChildrenAll(`[xo-source="${tag}"][xo-stylesheet='${stylesheet.href}']`)[0] || !tag && target.querySelector(`[xo-stylesheet="${stylesheet.href}"]:not([xo-source])`)) || target;
								//if (store && store !== xover.stores.active && instanceOf.call(target, Node) && [...target.querySelectorAll(`[xo-source]`)].some(source => source.store === xover.stores.active)) continue;
								if (!(instanceOf.call(target, Node) /*&& document.contains(target)*/ && [target, target.parentNode].includes(stylesheet.srcElement || target))) { //
									continue;
								}
								//let active_element = document.activeElement;
								//if (target.contains(active_element)) {
								//    await xover.delay(100);
								//    xover.delay(250).then(() => active_element.classList && active_element.classList.remove("xo-working"))
								//}

								if (data.nodeType == Node.DOCUMENT_NODE && !data.firstElementChild) {
									data.append(xover.xml.createNode(`<xo:empty xo:id="empty" xmlns:xo="http://panax.io/xover"/>`).seed())
								}

								data.store = store;
								data.target = target;
								////data.disconnected = false;
								//target.tag = data.tag;

								//if ([...target.queryChildrenAll(`[xo-source]`)].find(el => el.store === store && !stylesheets.map(stylesheet => stylesheet.document).includes(el.stylesheet))) {
								//    debugger
								//}
								/*if (target.localName !== 'slot' && (!(target.id == new_node.id && target.getAttribute("xo-source") == new_node.getAttribute("xo-source") && target.getAttribute("xo-stylesheet") == new_node.getAttribute("xo-stylesheet") && new_node.constructor == target.constructor))) {*/
								let dom;
								//if (!(xsl instanceof Document)) {
								//    if (instanceOf.call(data.firstElementChild, HTMLElement, SVGElement)) {
								//        targets.push(data);
								//    } else {
								//        targets.push(new Text());
								//    }
								//    continue;
								//}
								data.tag = (store || {}).tag//*'#' + */(xsl.href || '').split(/[\?#]/)[0];
								//let target_class = target.getAttributeNode("class");
								//target.classList.add('xo-loading');
								////await xover.delay(1);
								////await new Promise(resolve => {
								////    requestAnimationFrame(() => {
								////        setTimeout(async () => {
								xover.init.customComponents(xsl)
								if (xsl) {
									action = xsl.action || action;
									dom = await data.transform(xsl, { target });
								} else if (instanceOf.call(data.firstElementChild, HTMLElement, SVGElement)) {
									action = "replace"
									dom = data
									data = null;
								}
								if (!target.checkVisibility()) {
									console.warn("Target is not visible");
								}
								if (!(dom && dom.nodeType) || !isCurrentStore()) continue;
								dom.selectNodes(`//@*[name()="xo:id"]`).remove(); // provisionally removes xo:id attributes
								dom.selectNodes(`//html:script/@*[name()='xo:id']|//html:style/@*[name()='xo:id']|//html:meta/@*[name()='xo:id']|//html:link/@*[name()='xo:id']`).remove();
								dom.selectNodes('//@xo-slot[.="" or .="xo:id"]').forEach(el => {
                                    // Preserve the explicit opt-out on native form controls.
                                    if (el.value === '' && ['input', 'select', 'textarea', 'button', 'progress'].includes(el.ownerElement?.localName)) return;
                                    el.parentNode && el.parentNode.removeAttributeNode(el);
                                });
								if (target.shadowRoot) {
									let adopted_stylesheet = target.adoptedStyleSheets;
									if (!adopted_stylesheet || !adopted_stylesheet.cssRules.length) {
										await target.adoptStylesheets(...[...target.ownerDocument.adoptedStyleSheets, ...target.ownerDocument.querySelectorAll(`link[rel="stylesheet"]`)].map(el => xover.URL(el.href)));
									}
									//if (dom.nodeType === Node.DOCUMENT_NODE) {
									//    const fragment = dom.createDocumentFragment();
									//    fragment.append(...dom.childNodes);
									//    dom = fragment;
									//}
									//for (const el of [...dom.queryChildrenAll('[xo-source]')].filter(el => el.source === target.source && el.stylesheet == target.stylesheet)) {
									//    debugger
									//    //dom.replaceContent(...el.childNodes)
									//}
								}
								//target.classList.remove('xo-loading');
								//if (!target_class && !target.classList.length) target.removeAttribute("class")
								////            resolve();
								////        }, 0);
								////    });
								////});

								//xsl && typeof (dom.querySelectorAll) == 'function' && dom.querySelectorAll(`[xo-stylesheet="${xsl.resource}"]`).forEach(el => el.removeAttribute("xo-stylesheet"));

								for (let attr of dom.selectNodes(`//@*[starts-with(local-name(),"on")]`).filter(attr => existsFunction(attr.value))) {
									let fn = eval(attr.value);
									attr.ownerElement.addEventListener(attr.localName.replace(/^on/, ''), fn);
									attr.remove()
								}

								let documentElement = [Node.DOCUMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(dom.nodeType) && (dom.queryChildren(":only-child") || dom.queryChildren(`:not(link,script,style)`) || dom.firstElementChild || dom.lastChild) || dom;
								if (!documentElement) {
									return new Comment("ack:empty")
								}

								//dom.querySelectorAll('[xo-scope="inherit"]').forEach(el => el.removeAttribute("xo-scope"));
								//let stylesheet_href = xsl.resource;
								for (let el of dom.children || []) {
									//el.document = this;
									//Object.defineProperty(el, 'scope', { value: this, writable: true, configurable: true, enumerable: true });
									tag && Object.defineProperty(el, 'tag', { value: tag, writable: true, configurable: true, enumerable: true });
									el.contextNode = scope; //data
									!instanceOf.call(el, HTMLHtmlElement) && el.attributes.toArray().filter(attr => attr.name.split(":")[0] === 'xmlns').remove();
									//if (![HTMLStyleElement, HTMLScriptElement, HTMLLinkElement].includes(el.constructor)) {
									//    tag && el.setAttributeNode(el.getAttributeNode("xo-source") || el.createAttributeNS(null, "xo-source", tag));
									//    /*if (tag === "context:store" && !el.hasOwnProperty("store")) {
									//        Object.defineProperty(el, 'store', { configurable: false, enumerable: false, writable: true, value: stylesheet.store || self });
									//    }*/
									//    stylesheet_href && el.setAttributeNode(el.getAttributeNode("xo-stylesheet") || el.createAttributeNS(null, "xo-stylesheet", stylesheet_href));
									//}
								}
								if (!isCurrentStore()) continue;
								const mount = stylesheet.activeView && configured_target && action !== 'append' ? target : null;
								let previous_views = [];
								if (documentElement.nodeType === Node.ELEMENT_NODE) {
									const legacy_render = documentElement.hasAttribute("xo-stylesheet") || target.hasAttribute && target.hasAttribute("xo-stylesheet");

									const render_document = source => {
										source = source && (source.document || source);
										return source && (source.nodeType === Node.DOCUMENT_NODE ? source : source.ownerDocument) || null;
									}
									const get_attr_source = attr => {
										return attr && (attr.source || xover.references.source.call(attr)) || null;
									}
									const getSignatureAttributes = target => {
										let sourceAttr = target.getAttributeNode("xo-stylesheet") || target.getAttributeNode("xo-source");
										let storeAttr = target.getAttributeNode("xo-store") || (sourceAttr || {}).name === 'xo-stylesheet' && target.getAttributeNode("xo-source");
										return { sourceAttr, storeAttr }
									}
									const get_render_store = node => get_attr_source(getSignatureAttributes(node).storeAttr);
									const get_render_source = node => get_attr_source(getSignatureAttributes(node).sourceAttr);
									let target_scope = target.getAttributeNode("xo-scope");
									let new_scope_attr = documentElement.getAttributeNode("xo-scope");
									let new_store_attr = documentElement.getAttributeNode("xo-store");

									let { sourceAttr: target_source, storeAttr: target_store } = getSignatureAttributes(target);
									let store_name = (target_store || new_store_attr || target_source && target_source.name === "xo-stylesheet" && target.getAttributeNode("xo-source") || {}).name || (legacy_render ? "xo-source" : "xo-store");
									let source_name = (target_source || {}).name || (legacy_render ? "xo-stylesheet" : "xo-source");
									//TODO: Revisar esta implementación
									let initializes_own_source = target_source && target_source.name === "xo-source"
										&& target_source.value === ((target_store || {}).value || (store || {}).tag || "");
									let rendered_source = typeof stylesheet.href === "string" ? stylesheet.href
										: (stylesheet.href || {}).value || (xsl || {}).tag || (xsl || {}).href;
									// xo-source names the producer of rendered DOM. An invocation whose
									// source and store are the same is an initializer, so each XSL
									// result receives the identity of the stylesheet that produced it.
									let xo_source = initializes_own_source && rendered_source
										? documentElement.createAttribute("xo-source", rendered_source)
										: target_source && target_source.cloneNode() || xsl && documentElement.createAttribute(source_name, rendered_source);
									let xo_stylesheet;
									if (xo_source?.name === 'xo-stylesheet') xo_stylesheet = xo_source;

									let xo_scope = new_scope_attr || target_scope && target_scope.cloneNode();
									let xo_store = target_store && (target_store === target_scope ? xo_scope : target_store.cloneNode()) || new_store_attr || store && documentElement.createAttribute(store_name, store.tag || store.href || self.href || "");
									if (xo_scope && ["null", "undefined"].includes(xo_scope.value)) xo_scope.value = "";

									let same_target = documentElement.nodeName.toLowerCase() === 'body' || (target_source || target_store || target_scope || documentElement.nodeName.toLowerCase() === target.nodeName.toLowerCase()) && target.isEquivalentNode(documentElement);
									if (!same_target) {
										const id = documentElement.id || target.getAttribute("id") || "";
										let matches = target.queryChildrenAll(`[id="${id}"],[xo-stylesheet],[xo-source],[xo-store],[xo-scope]`).filter(el => {
											if (!xover.references.isSection(el)) return false;
											let { sourceAttr, storeAttr } = getSignatureAttributes(el);
											return render_document(get_attr_source(storeAttr)) === render_document(scope)
												&& render_document(get_attr_source(sourceAttr)) === render_document(xsl)
										})
										if (mount) {
											// Views use the same outlet across routes. Leave its other children alone.
											previous_views = [...mount.children].filter(el => active_store_views.has(el) && active_store_views.get(el) !== store);
										}
										const mounted_view = matches[0] || previous_views.shift();
										let render_attrs = {};
										if (!mounted_view) {
											if (xo_source) render_attrs[xo_source.name] = xo_source;
											if (xo_store && xo_store !== xo_scope) render_attrs[xo_store.name] = xo_store;
											if (xo_scope) render_attrs[xo_scope.name] = xo_scope;
										}
										target = mounted_view || target.appendChild(document.createElement("slot", render_attrs));
										if (!mounted_view) {
											// The placeholder represents data already being rendered. Resolving
											// its scope from the URL can create another, empty source document.
											const placeholder_scope = target.getAttributeNode("xo-scope") || target.getAttributeNode(store_name) || target;
											Object.defineProperty(placeholder_scope, 'scope', { configurable: true, enumerable: false, writable: true, value: render_scope });
										}
										if (id) {
											documentElement.id = id;
											target.id = id;
										}
									}
									if (xo_store && xo_store !== xo_scope) Object.defineProperty(xo_store, 'source', { configurable: true, enumerable: false, writable: true, value: scope });
									if (xo_scope) Object.defineProperty(xo_scope, 'source', { configurable: true, enumerable: false, writable: true, value: scope });
									if (xo_source) Object.defineProperty(xo_source, 'source', { configurable: true, enumerable: false, writable: true, value: xo_stylesheet ? scope : xsl });
									if (xo_stylesheet) Object.defineProperty(xo_stylesheet, 'source', { configurable: true, enumerable: false, writable: true, value: xsl });
									if (documentElement.nodeName.toLowerCase() === 'body' && !["body", "slot"].includes(target.nodeName.toLowerCase())) {
										let new_node = target.cloneNode()
										new_node.applyAttributes([...documentElement.attributes]);
										new_node.replaceContent(...documentElement.childNodes)
										documentElement.replaceWith(new_node);
										documentElement = new_node;
									}
									// A rendered section must keep the identity of the invocation it
									// materialized. Parent renders recreate that invocation, and the
									// reconciler uses this signature to transplant the live child instead
									// of replacing it with the freshly generated placeholder.
									const preserves_origin = target.nodeType === Node.ELEMENT_NODE && (
										xover.references.isSection(target)
										|| !target.hasAttributes() && target.localName === documentElement.localName && target.stamp
									);
									if (preserves_origin) {
										let existing_origin = xover.references.normalizeOriginSignature(target.getAttribute("xo-origin-stamp"));
										let origin_signature = existing_origin || xover.references.originSignature.call(target);
										if (origin_signature) documentElement.setAttribute("xo-origin-stamp", origin_signature);
									}
									xo_store && xo_store !== xo_scope && documentElement.importAttributeNode(xo_store, { silent: true });
									xo_scope && documentElement.importAttributeNode(xo_scope, { silent: true });
									xo_source && documentElement.importAttributeNode(xo_source, { silent: true });
									xo_stylesheet && documentElement.importAttributeNode(xo_stylesheet, { silent: true });
									// Bind the resolved data node before aliases or the document root change.
									const scope_owner = documentElement.getAttributeNode("xo-scope") || documentElement.getAttributeNode(store_name) || documentElement;
									let resolved_scope = xo_scope ? await documentElement.scope : render_scope;
									if (resolved_scope === scope && scope.nodeType === Node.DOCUMENT_NODE) resolved_scope = render_scope;
									Object.defineProperty(scope_owner, 'scope', { configurable: true, enumerable: false, writable: true, value: resolved_scope });
									const store_attribute = documentElement.getAttributeNode(store_name);
									if (store_attribute && store) Object.defineProperty(store_attribute, 'store', { configurable: true, enumerable: false, writable: true, value: store });
									action = action || render_document(get_render_store(target) || scope) === render_document(scope) && render_document(get_render_source(target) || xsl) === render_document(xsl) && "combine" || "replace";
									if (action === 'replace' || (target.getAttribute("xo-swap") || '').split(/\s+/g).includes("self::*")) {
										//documentElement.setAttribute("xo-swap", documentElement.getAttribute("xo-swap") || target.getAttribute("xo-swap") || "self::*");
										documentElement.renderMethod = "replace";
										//	if (new_target && new_target.contains(target)) {
										//		if (new_target.isEqualNode(documentElement)) {
										//			targets.push(new_target)
										//			continue;
										//		} else {
										//			new_target.replaceWith(documentElement);//.cloneNode(true))
										//		}
										//	} else {
										//		target.replaceContent(documentElement);//.cloneNode(true))
										//	}
										//	targets.push(target);
										//	dom = documentElement;
										//	//continue;
									}
									if (action !== 'replace') {
										documentElement.applyAttributes([...target.attributes].filter(attr => ["class", "style"].includes(attr.name) || !documentElement.hasAttribute(attr.name)));
										//render_manager.set(target, render_manager.get(target) || xover.delay(1).then(async () => {
									}
									const shadow_dependants = [...dom.querySelectorAll('[shadowrootmode]:not(template):not([shadowrootmode="composed"])')/*, ...[...dom.queryChildrenAll('[xo-source]')].filter(el => el.source !== target.source || target.shadowRoot && el.source == target.source)*/];
									for (const el of shadow_dependants) {
										typeof (el.encapsulate) == 'function' && el.encapsulate();
									}
								}
								let old = target.cloneNode(true);
								if (!isCurrentStore()) continue;
								if (mount && target.parentElement === mount && !active_store_views.has(target)) {
									active_store_views.set(target, store);
								}
								target = await xover.dom.combine.call(this, target, dom, isCurrentStore);
								if (mount && target.parentElement === mount) {
									if (isCurrentStore() || !active_store_views.has(target)) active_store_views.set(target, store);
									if (isCurrentStore()) {
										for (const view of [...mount.children]) {
											if (active_store_views.has(view) && active_store_views.get(view) !== store) view.remove();
										}
									}
								}
								//Object.defineProperty(target, 'scope', { value: this, writable: true, configurable: true, enumerable: true });
								//target.contextNode = scope;

								xover.delay(10).then(() => {
									let render_event = new xover.listener.Event('render', { store, tag: (xsl || {}).href, stylesheet: xsl, target, dom: target, context: target.contextNode, old }, target);
									window.dispatchEvent(render_event);
									if (render_event.cancelBubble || render_event.defaultPrevented) return target;
								})
								targets.push(target);
							}
							return Promise.resolve(targets);
						},
						writable: false, enumerable: false, configurable: false
					});
				}

				Date.prototype.toISOString = function () {/*Current method ignores z-time offset*/
					let tzo = -this.getTimezoneOffset(),
						dif = tzo >= 0 ? '+' : '-',
						pad = function (num) {
							let norm = Math.floor(Math.abs(num));
							return (norm < 10 ? '0' : '') + norm;
						};

					return this.getFullYear() +
						'-' + pad(this.getMonth() + 1) +
						'-' + pad(this.getDate()) +
						'T' + pad(this.getHours()) +
						':' + pad(this.getMinutes()) +
						':' + pad(this.getSeconds()) +
						'.' + pad(this.getMilliseconds()) +
						'Z';
				}

				Date.prototype.toLongDateString = function (format = 'es-mx') {
					let date = this;
					const monthNames = {
						"es-mx": ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
							"Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
						]
					};
					if (date instanceof Date) {
						date = date.toISOString()
					}
					let parts = date.match(/(\d{4})(\/|-)(\d{1,2})\2(\d{1,2})/)
					if (format.indexOf('es') === 0) {
						return parts[4] + ' de ' + monthNames[format][parseInt(parts[3]) - 1] + ' de ' + parts[1];
					}
				}
			}

			// Production steps of ECMA-262, Edition 5, 15.4.4.18
			// Reference: http://es5.github.com/#x15.4.4.18
			if (!Array.prototype.forEach) {
				Array.prototype.forEach = function forEach(callback, thisArg) {
					'use strict';
					let T, k;

					if (this == null) {
						throw new TypeError("this is null or not defined");
					}

					let kValue,
						// 1. Let O be the result of calling ToObject passing the |this| value as the argument.
						O = Object(this),

						// 2. Let lenValue be the result of calling the Get internal method of O with the argument "length".
						// 3. Let len be ToUint32(lenValue).
						len = O.length >>> 0; // Hack to convert O.length to a UInt32

					// 4. If IsCallable(callback) is false, throw a TypeError exception.
					// See: http://es5.github.com/#x9.11
					if ({}.toString.call(callback) !== "[object Function]") {
						throw new TypeError(callback + " is not a function");
					}

					// 5. If thisArg was supplied, let T be thisArg; else let T be undefined.
					if (arguments.length >= 2) {
						T = thisArg;
					}

					// 6. Let k be 0
					k = 0;

					// 7. Repeat, while k < len
					while (k < len) {

						// a. Let Pk be ToString(k).
						//   This is implicit for LHS operands of the in operator
						// b. Let kPresent be the result of calling the HasProperty internal method of O with argument Pk.
						//   This step can be combined with c
						// c. If kPresent is true, then
						if (k in O) {

							// i. Let kValue be the result of calling the Get internal method of O with argument Pk.
							kValue = O[k];

							// ii. Call the Call internal method of callback with T as the this value and
							// argument list containing kValue, k, and O.
							callback.call(T, kValue, k, O);
						}
						// d. Increase k by 1.
						k++;
					}
					// 8. return undefined
				};
			}

			for (let prop of ['select', 'set', 'setAttribute', 'setAttributeNS', 'get', 'getAttribute', 'getAttributeNS', 'remove', 'removeAttribute', 'append', 'appendBefore', 'appendAfter', 'textContent', 'value', 'replaceChildren', 'replaceContent']) {
				let prop_desc = Object.getOwnPropertyDescriptor(Node.prototype, prop) || Object.getOwnPropertyDescriptor(Element.prototype, prop);
				if (!prop_desc) {
					continue
				}
				if (prop_desc.value) {
					if (NodeSet.prototype.hasOwnProperty(prop)) continue;
					Object.defineProperty(NodeSet.prototype, prop, {
						value: prop_desc.value && function (...args) {
							results = [];
							for (let target of this) {
								if (typeof (target[prop]) == 'function') {
									results.push(target[prop].apply(target, args))
								} else {
									results.push(null)
								}
							}
							return results;
						},
						writable: true, enumerable: false, configurable: false
					});
				} else {
					if (NodeSet.prototype.hasOwnProperty(prop)) continue;
					Object.defineProperty(NodeSet.prototype, prop, {
						get: prop_desc.get && function () {
							results = [];
							for (let target of this) {
								if (typeof (target) == 'object' && prop in target) {
									results.push(target[prop])
								} else {
									results.push(null)
								}
							}
							return results;
						},
						set: prop_desc.set && function (value) {
							results = [];
							for (let target of this) {
								if (typeof (target) == 'object' && prop in target) {
									results.push(target[prop] = value)
								} else {
									results.push(null)
								}
							}
							return results;
						},
						enumerable: false, configurable: false
					});
				}
			}

			if (xsltExtensionsReady) await xsltExtensionsReady;
			targetWindow.modernized = true;
		}
	} catch (e) {
		targetWindow.modernized = false;
		throw (e)
	} finally {
		if (targetWindow !== top.window) {
			xover.listener.on.call(targetWindow)
			//    /* Copy prototypes to context target in order to instanceof check to pass */
			//    let isConstructor = function (fn) {
			//        try {
			//            return typeof fn === 'function' && fn.prototype && fn.prototype.constructor === fn;
			//        } catch (e) {
			//            return false;
			//        }
			//    }

			//    const globalDescriptors = Object.getOwnPropertyDescriptors(top.window);

			//    Object.keys(globalDescriptors).forEach((key) => {
			//        if (isConstructor(top.window[key])) {
			//            if (targetWindow[key]) {
			//                //targetWindow[key] = top.window[key];
			//                Object.setPrototypeOf(top.window[key], targetWindow[key].prototype);
			//                console.log(`Copied ${key}`)
			//            }
			//        }
			//    });
		}
	}
}

Object.defineProperty(xover.stores, 'restore', {
	value: async function (name_list = []) {
		name_list = name_list instanceof Array && name_list || [name_list];
		let restoring = [];
		if (xover.session.disableCache) return restoring;

		let store = await xover.storehouse.sources;
		let records = await store.openCursor();

		for (let [key, file] of records) {
			if (name_list.length && !name_list.includes(key)) continue;

			let document = await xover.storehouse.read('sources', key);
			if (!(document instanceof Document)) continue;

			console.log('Restoring document ' + key);
			xover.sources[key] = document;
			restoring.push(xover.sources[key]);
		}

		return restoring;
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.stores, 'seed', {
	get: function () {
		return xover.stores[xover.site.seed] || xover.stores["#"];
	}
});

Object.defineProperty(xover.stores, 'inherit', {
	get: function () {
		return this.seed;
	}
});

class NodeSet extends Array {
	constructor(...args) {
		super(...args)
	}

	highlight() {
		this.forEach(node => { [...document.querySelectorAll(`#${node.getAttributeNS("http://panax.io/xover", "id")},[xo-scope='${node.getAttributeNS("http://panax.io/xover", "id")}']`)].map(target => target.style.outline = '#f00 solid 2px') })
	}

	showTable(...args) {
		let entries = [...this].map(node => [...(node instanceof Attr ? [node] : node.attributes || [])].map(el => [el.name, el]).concat([["node", node]]));
		let show_all = false;
		let columns = Object.fromEntries(Object.keys(Object.fromEntries(entries.flat())).map(key => [key]).concat([["node", String]]));
		for (let i = args.length - 1; i >= 0; --i) {
			if (typeof (args[i]) == 'string') {
				if (args[i] == '*') {
					show_all = true;
				} else {
					columns[args[i]] = undefined;
				}
			}
			if (args[i].constructor == {}.constructor) {
				for (let key in args[i]) {
					columns[key] = args[i][key];
					if (args[i][key] === false) delete columns[key]
				}
			}
			args.splice(i, 1)
		}
		let rows = entries.map(entry => Object.fromEntries(entry.filter(([key]) => key in columns).map(([key, el]) => [key, columns[key] ? columns[key].call(el, el) : (+el.value == el.value ? +el.value : el.value)])))
		return console.table(rows, show_all && [] || Object.keys(columns))
	}
}

class MutationSet extends Array {
	constructor(...args) {
		super(...args)
	}

	consolidate(mutation_filter = function ({ mutation, target, host }) {
		return (mutation.attributeName == "xo-static" || [target.closest('.xo-silent,.xo-silent-off') || host.nodeType === Node.ELEMENT_NODE && host || top.window.document.createElement('p')].filter(node => node.classList.contains('xo-silent') && !node.classList.contains('xo-silent-off') || instanceOf.call(node, CustomElement)).length)
	}) {
		const distinctMutationRecords = function (mutationList) {
			const seenRecords = new Map();
			const distinctRecords = [];

			for (const record of mutationList.filter(mutation => !["http://panax.io/xover", "http://www.w3.org/2000/xmlns/"].includes(mutation.attributeNamespace))) {
				if (record.type == "attributes" && record.oldValue === null && !record.target.hasAttributeNS(record.attributeNamespace, record.attributeName)) {
					continue;
				}
				const serializedRecord = JSON.stringify({
					type: record.type,
					attributeName: record.attributeName,
					oldValue: String(record.oldValue),
					addedNodes: Array.from(record.addedNodes).map(node => node.nodeName),
					removedNodes: Array.from(record.removedNodes).map(node => node.nodeName)
				});

				if (!seenRecords.has(record.target)) {
					seenRecords.set(record.target, new Set([serializedRecord]));
					distinctRecords.push(record);
				} else {
					const serializedSet = seenRecords.get(record.target);
					if (!serializedSet.has(serializedRecord)) {
						serializedSet.add(serializedRecord);
						distinctRecords.push(record);
					}
				}
			}
			return distinctRecords;
		}
		const mutationList = distinctMutationRecords(this);
		let mutated_targets = new Map();
		let param_listener = new Set();
		for (let mutation of mutationList.filter(mutation => !["http://panax.io/xover", "http://www.w3.org/2000/xmlns/"].includes(mutation.attributeNamespace))) {
			let target = mutation.target.nodeType === Node.TEXT_NODE && mutation.target.parentNode || mutation.target;
			let inserted_ids = [];
			let host = target.host || '';
			if (mutation_filter({ mutation, target, host })) { //TODO: Improve host performance by ignoring descendant changes
				continue;
			}

			let value = mutated_targets.get(target) || {};
			let isHTMLElement = (target.nodeType === Node.ELEMENT_NODE && [xover.spaces["html"], xover.spaces["svg"]].includes(target.namespaceURI))
			//if (!(target.nodeType === Node.ELEMENT_NODE && [xover.spaces["html"], xover.spaces["svg"]].includes(target.namespaceURI))) {
			//	//do nothing
			//} else
			if (mutation.target instanceof Text) {
				value.texts = value.texts || new Map();
				if (!value.texts.has(mutation.target)) {
					value.texts.set(mutation.target, `${mutation.target}`)
				}
			} else if (mutation.type == "attributes") {
				if (target.closest(mutation.attributeName.split('-').map((attr, ix, arr) => `[xo-silence*="@${arr.slice(0, ix + 1).join('-') + (arr.length > 1 ? '-' : '') + '\\*'}"]`).join(','))) continue;
				let attribute = target.getAttributeNodeNSOrMock(mutation.attributeNamespace, mutation.attributeName);
				let attr = attribute.name;
				let oldValue = mutation.oldValue;
				if (String(attribute.value) == String(oldValue) || attribute.silent) {
					delete attribute.silent;
					continue;
				}
				let swap_items = (target.getAttribute("xo-swap") || '').split(/\s+/g);
				const staticSet = new Set((target.getAttribute("xo-static") || "").split(/\s+/).filter(Boolean));
				if (isHTMLElement) {
					if (oldValue !== null && !target.hasAttribute(attr) && !swap_items.includes(`@${attr}`)) {
						staticSet.add(`-@${attr}`);
					}
					if (attr === "class" && !swap_items.includes(`@${attr}`)) {
						const prev = new Set((oldValue || '').split(/\s+/).filter(Boolean));
						const curr = new Set((target.getAttribute("class") || '').split(/\s+/).filter(Boolean));
						for (const cls of curr) {
							if (staticSet.has(`-.${cls}`)) {
								staticSet.delete(`-.${cls}`);
							}
						}
						for (const cls of prev) {
							if (!curr.has(cls) && !swap_items.includes(`.${attr}`)) {
								staticSet.add(`-.${cls}`);
							}
						}
					}
					if (attr === "style" && oldValue !== null && !swap_items.includes(`@${attr}`)) {
						const dummy = document.createElement("div");
						dummy.setAttribute("style", oldValue);
						const oldProps = new Set();
						for (const [prop] of dummy.attributeStyleMap) {
							oldProps.add(prop);
						}
						const currProps = new Set();
						if (target.attributeStyleMap) {
							for (const [prop] of target.attributeStyleMap) currProps.add(prop);
						} else {
							// fallback: parse keys
							(target.getAttribute("style") || "").split(';').map(s => s.split(':')[0].trim()).filter(Boolean)
								.forEach(p => currProps.add(p));
						}
						for (const prop of currProps) {
							if (staticSet.has(`-${prop}`)) {
								staticSet.delete(`-${prop}`);
							}
						}
						for (const prop of oldProps) {
							if (!currProps.has(prop) && !swap_items.includes(`@${attr}`)) {
								staticSet.add(`-${prop}`);
							}
						}
					}

					const newStatic = [...staticSet].sort().join(' ');
					if (!newStatic) {
						target.removeAttribute("xo-static");
					} else if (newStatic !== target.getAttribute("xo-static")) {
						target.setAttribute("xo-static", newStatic);
						const staticAttr = target.getAttributeNode("xo-static");
						staticAttr.silent = true;
					}
				}
				let node = target;
				if (node.matches(`[xo-stylesheet],[xo-source]`)) {
					let stylesheet = node.stylesheet;
					if (stylesheet) {
						for (let param of xover.listener.params[attribute.name] || []) {
							if (stylesheet.contains(param)) {
								param_listener.add(param)
							}
						}
					}
				} else if ((node.attributes || {})["name"]) {
					for (let param of xover.listener.params[`${node.localName}:${node.attributes.name}`] || []) {
						param_listener.add(param)
					}
				}
				value.attributes = value.attributes || {};
				value.attributes[mutation.attributeNamespace || ''] = value.attributes[mutation.attributeNamespace || ''] || {};
				value.attributes[mutation.attributeNamespace || ''][mutation.attributeName] = [attribute, mutation.oldValue];
			}
			mutation.removedNodes.length && mutation.removedNodes.filter(node => !node.inert).forEach(node => {
				if ((node.attributes || {})["name"]) {
					for (let param of xover.listener.params[`${node.localName}:${node.attributes.name}`] || []) {
						param_listener.add(param)
					}
				}
				let descriptor_formerParentNode = Object.getPropertyDescriptor(node, 'formerParentNode') || { writable: true };
				if (!node.formerParentNode && (descriptor_formerParentNode.hasOwnProperty("writable") ? descriptor_formerParentNode.writable : true)) {
					Object.defineProperty(node, 'formerParentNode', { value: target, writable: true, configurable: true });
				}
				let descriptor_formerPreviousSibling = Object.getPropertyDescriptor(node, 'formerPreviousSibling') || { writable: true };
				if (!node.formerPreviousSibling && (descriptor_formerPreviousSibling.hasOwnProperty("writable") ? descriptor_formerPreviousSibling.writable : true)) {
					Object.defineProperty(node, 'formerPreviousSibling', { value: mutation.previousSibling, writable: true, configurable: true });
				}
				let descriptor_formerNextSibling = Object.getPropertyDescriptor(node, 'formerNextSibling') || { writable: true };
				if (!node.formerNextSibling && (descriptor_formerNextSibling.hasOwnProperty("writable") ? descriptor_formerNextSibling.writable : true)) {
					Object.defineProperty(node, 'formerNextSibling', { value: mutation.nextSibling, writable: true, configurable: true });
				}
			})
			value.removedNodes = value.removedNodes || [];
			value.removedNodes.push(...mutation.removedNodes.filter(node => !node.inert && !target.contains(node)));
			let reallocatedNodes = mutation.removedNodes.filter(node => !node.inert && target.contains(node));
			value.reallocatedNodes = value.reallocatedNodes || [];
			value.reallocatedNodes.push(...reallocatedNodes);
			value.addedNodes = value.addedNodes || [];
			value.addedNodes.push(...mutation.addedNodes.filter(node => target.contains(node) && value.reallocatedNodes.indexOf(node) == -1));
			mutation.addedNodes.filter(node => !node.inert).forEach(node => {
				if ((node.attributes || {})["name"]) {
					for (let param of xover.listener.params[`${node.localName}:${node.attributes.name}`] || []) {
						param_listener.add(param)
					}
				}
			})
			if (value.attributes || value.removedNodes.length || value.addedNodes.length || value.reallocatedNodes.length) {
				mutated_targets.set(target, value);
			}
		}
		Object.defineProperty(mutated_targets, "listeners", { value: param_listener, enumerable: true, configurable: false, writable: true })
		return mutated_targets;
	}
}

xover.xml.createFromActiveX = function () {
	if (typeof arguments.callee.activeXString != "string") {
		let versions = ["MSXML2.DOMDocument"];

		for (let i = 0, len = versions.length; i < len; i++) {
			try {
				let xmldom = new ActiveXObject(versions[i]);
				arguments.callee.activeXString = versions[i];
				return xmldom;
			} catch (ex) {
				//skip
			}
		}
	}
	return new ActiveXObject(arguments.callee.activeXString);
}

xover.xml.getNamespaces = function (...args) {
	let namespaces = {};
	for (let a = 0; a < args.length; ++a) {
		if (!args[a]) {
			continue;
		}
		if (args[a].getNamespaces) {
			namespaces.merge(args[a].getNamespaces())
		} else if (typeof (args[a].selectSingleNode) != 'undefined') {
			let sXML = (args[a].document || args[a]).toString();
			if (sXML) {
				if (sXML.match(/\bxml:/)) {
					namespaces["xml"] = "http://www.w3.org/XML/1998/namespace";
				}
				namespaces.merge(JSON.parse('{' + (sXML.match(/(xmlns:\w+)=(["'])([^\2]+?)\2/ig) || []).join(", ").replace(/xmlns:(\w+)=(["'])([^\2]+?)\2/ig, '"$1":$2$3$2') + '}'));
			}
		}
	}
	return namespaces;
}

xover.xml.setNamespaces = function (xml_document, namespaces) {
	Object.entries(namespaces).forEach(ns => {
		xml_document.setAttribute(ns[0], ns[1], false);
	})
	return xml_document;
}

xover.xml.createNamespaceDeclaration = function () {
	let namespaces = xover.xml.getNamespaces.apply(this, arguments);
	return Object.entries(namespaces).map(([key, value]) => `xmlns:${key}="${value}"`).join(" ");
}

xover.Response = function (response, request, transientQuery = false) {
	if (response instanceof xover.Response) return response; // TODO check if new constructor has been used
	if (!(this instanceof xover.Response)) return new xover.Response(response, request, transientQuery);
	if (!instanceOf.call(response, Response)) {
		let headers;
		if (response != null && ![Blob, ArrayBuffer, DataView, FormData, ReadableStream, URLSearchParams, String].includes(response.constructor)) {
			if (instanceOf.call(response, Node)) {
				headers = { "Content-type": response.documentElement && response.documentElement.namespaceURI == 'http://www.w3.org/1999/XSL/Transform' ? "text/xsl" : "text/xml" };
				response = response.stringify()
			} else {
				headers = { "Content-type": "text/plain" };
				response = `${response}`;
			}
		}
		response = new Response(response, { status: !response ? 204 : 200, headers });
	}
	const _original = response.clone();
	let url = request.url;
	let file_name = new URL(url).pathname.replace(new RegExp(location.pathname.replace(/[^/]+$/, "")), "");
	if (response.status == 404) {
		if (file_name in xover.sources.defaults) {
			response = new Response(xover.sources.defaults[file_name], { headers: { "Content-type": "text/xsl" } })
		}/* else if (request.settings.tag in xover.sources.defaults) {
            response = new Response(xover.sources.defaults[request.settings.tag], { headers: { "Content-type": "text/xml" } })
        }*/
	}
	const self = this;
	Object.defineProperty(self, 'originalResponse', {
		get: function () {
			return _original.clone();
		}
	});
	Object.defineProperty(self, 'request', {
		get: function () {
			return request;
		}
	});
	Object.defineProperty(self, 'tags', {
		get: function () {
			return request.tags;
		}
	});
	Object.defineProperty(response, 'url', {
		get: function () {
			return url;
		}
	});
	let _basepath = response.headers.get("x-basepath") || '';
	Object.defineProperty(response, 'basepath', {
		get: function () {
			return _basepath
		}, set: function (input) {
			_basepath = input
		}
	});
	//Object.defineProperty(response, 'path', {
	//    get: function () {
	//        let pathname = this.pathname.replace(/[^/]+$/, "");
	//        if (this.origin == window.location.origin) {
	//            pathname = pathname.replace(new RegExp(`^/?${location.basepath}/?`), '');
	//        }
	//        pathname = pathname.replace(new RegExp(`^/?${this.basepath.replace(/^\/|\/$/, '')}/?`), '');
	//        return pathname.replace(/^\/|\/$/, "") + "/"


	//        return url;
	//    }
	//});
	for (let prop of ['hash', 'host', 'hostname', 'href', 'origin', 'password', 'pathname', 'port', 'protocol', 'search', 'searchParams', 'username']) {
		Object.defineProperty(response, prop, {
			get: function () {
				return url[prop];
			}
		});
	}
	Object.defineProperty(self, 'settings', {
		get: function () {
			return request.settings || {};
		}
	});
	Object.defineProperty(self, 'render', {
		value: function (...args) {
			let response = /*this.json || */this.document || this.body || `${this.statusText}: ${file_name}`;
			if (this.status == 404 && decodeURI(file_name).indexOf("{$") != -1) {
				console.warn(`Couldn't fetch: ${file_name}`)
			} else if (response instanceof HTMLElement) {
				return Promise.reject(response)
			} else if (response.constructor === {}.constructor && response.message) {
				return String(response.message).render(...args)
			} else if (typeof (response.render) === 'function') {
				return response.render(...args)
			}
		}
	});
	let body = undefined;
	let processingBody;
	Object.defineProperty(self, 'processBody', {
		value: async function () {
			const contentLength = response.headers.get('content-length');
			const trackProgress = (stream, contentLength) => {
				let receivedLength = 0;

				const readStream = () => {
					stream.read().then(({ done, value }) => {
						let _progress = done ? 100 : (receivedLength += value.byteLength, (receivedLength / (contentLength || receivedLength)) * 100);
						request.updateProgress(_progress);

						if (!done) readStream();
					}).catch(e => {
						if (e.name === 'AbortError') {
							console.log('Fetch aborted', e);
						} else {
							console.error('Stream error:', e);
						}
					});
				};

				readStream();
			};
			const response_clone = response.clone();
			const stream = response_clone.body && response_clone.body.getReader();
			stream && trackProgress(stream, contentLength);

			let charset = {}.merge(
				Object.fromEntries([...new URLSearchParams((request.headers.get('Accept') || '').toLowerCase().replace(/;\s*/g, '&'))])
				, Object.fromEntries([...new URLSearchParams((response.headers.get('Content-Type') || '').toLowerCase().replace(/;\s*/g, '&'))])
			)["charset"] || '';
			let content_type = (response.headers.get('Content-Type') || 'text/plain').toLowerCase();
			let request_headers = ((this.settings || {}).headers || new Headers({}));

			let response_content;
			if (["opaque"].includes(response.type)) {
				response_content = "";
			} else if (content_type.indexOf("manifest") != -1 || (request.url.href || '').match(/(\.manifest|\.json)$/i)) {
				//await response.json().then(json => body = json);
				await response.text().then(text => body = text);
				response_content = body;
			} else if (content_type.indexOf("json") != -1 && charset.indexOf("iso-8859-1") == -1) {
				response_content = await response.json();
				body = JSON.stringify(response_content);
			} else if (content_type.split("/")[0].includes("image", "video", "audio") && ((request_headers.get("accept") || content_type).split(/\s*,\s*/ig)).includes(content_type)) {
				response_content = await response.blob();
			} else {
				const clonedResponse = response.clone();
				response_content = charset.indexOf("iso-8859-1") == -1 && await response.text() || "";
				if (charset.indexOf("iso-8859-1") != -1 || response_content.indexOf('�', 2) != -1 || response_content.indexOf('�', 0) != -1) {
					const buffer = await clonedResponse.arrayBuffer();
					const decoder = new TextDecoder('iso-8859-1');
					const text = decoder.decode(buffer);
					response_content = text;
				}
				if (response_content.substr(0, 2) === 'ÿþ') { //Removes BOM mark
					response_content = response_content.replace(/\x00/ig, '');
					response_content = response_content.substr(2);
				}
			}
			let cache_control = response.headers.get("Cache-Control") || request.headers.get("Cache-Control");
			expiry = (new URLSearchParams(cache_control || {}).get("max-age") || 0) * 1000;
			if (!transientQuery && expiry && request.cache !== 'no-store' && !["no-store"].includes(cache_control)) {
				xover.storehouse.write('sources', request.url.pathname, response_content, content_type);
			}

			Object.defineProperty(response, 'responseText', {
				get: function () {
					return response_content;
				}
			});

			let _body_type;
			Object.defineProperty(response, 'bodyType', {
				get: function () {
					if (_body_type) {
						return _body_type;
					} else if (["opaque"].includes(response.type)) {
						return 'ack';
					} else if (response_content instanceof Blob) {
						return 'blob';
					} else if (content_type.indexOf("html") != -1) {
						return "html";
					} else if (content_type.indexOf("json") != -1 || ((content_type.indexOf('application/octet-stream') != -1 || content_type.indexOf('text/plain') != -1 || content_type.indexOf('manifest') != -1 || (request.url.href || '').match(/(\.json)$/i)) && response_content.trimStart().toLowerCase().indexOf("{") == 0 && xover.json.isValid(xover.json.tryParse(response_content)))) {
						return "json";
					} else if (content_type.indexOf("xml") != -1 || content_type.indexOf("xsl") != -1 || ((content_type.indexOf('application/octet-stream') != -1 || content_type.indexOf('text/plain') != -1) && response_content.trimStart().toLowerCase().indexOf("<") == 0 && xover.xml.isValid(xover.xml.tryParse(response_content)))) {
						return "xml"
					} else {
						return "text";
					}
				}, set: function (input) {
					_body_type = input;
				}
			});
			switch (response.bodyType) {
				case "html":
					if (content_type.indexOf("xhtml") != -1 && response_content.trimStart().indexOf("<template") == 0) {
						try {
							let new_string = response_content
								.replace(/<(script|style)([^>]*)>([\S\s]*)<\/\1/g, `<$1$2><![CDATA[$3]]></$1`)
								.replace(/"[^"]*\{\{[^"]*"/g, (match) => match.replace(/([\{\}])/g, '$1$1'))

							let xsl_string =
								`<xsl:stylesheet version="1.0"
						xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
						xmlns="http://www.w3.org/1999/xhtml">
						<xsl:output method="xml" indent="no" />
						<xsl:template match="/">${new_string}</xsl:template>
					</xsl:stylesheet>`
							let xsl_normalizer = new DOMParser().parseFromString(xsl_string, 'text/xml')

							// aquí entra el procesador común
							let parsed = xover.xml.parseErrors.call(window.document, xsl_normalizer, xsl_string, { mime_type: 'text/xml', strict: true }, window.document)

							if (parsed && typeof parsed.then == 'function') {
								return parsed;
							}
							xsl_normalizer = parsed

							body = new DOMParser().parseFromString("<root/>", 'text/xml').transform(xsl_normalizer)
							break
						} catch (e) {
							response.settings = response.settings || {}
							response.settings.parsererror = e && e.message ? e.message : String(e)

							body = xover.string.toHTML(response_content)
							break
						}
					}

					body = xover.string.toHTML(response_content)
					Object.defineProperty(response, 'json', { value: null })
					Object.defineProperty(response, 'html', {
						get: function () {
							return body;
						}
					});
					break;
				case "xml":
					try {
						body = await xover.xml.createDocument(response_content.trim(), { autotransform: false });
					} catch (e) {
						try {
							body = await xover.xml.createFragment(response_content);
						} catch (e) {
							return Promise.reject(e)
						}
					}
					Object.defineProperty(response, 'json', {
						value: null
					});
					Object.defineProperty(response, 'xml', {
						get: function () {
							return body;
						}
					});
					break;
				case "json":
				case "manifest":
					body = xover.json.tryParse(response_content);
					if (body.constructor === {}.constructor) {
						Object.defineProperty(response, 'json', {
							get: function () {
								return body;
							}
						});
						if ((request.headers.get('Accept') || '').toLowerCase().indexOf("xml") != -1) {
							try {
								body = xover.xml.fromJSON(body);
								Object.defineProperty(response, 'xml', {
									get: function () {
										return body;
									}
								});
								_body_type = 'xml';
							} catch (e) {
								console.warn(e);
							}
						}
					} else {
						body = html(body)
					}
					break;
				case "blob":
					let obj;
					let type = response_content.type;
					const url = URL.createObjectURL(response_content);
					if (type.startsWith('image/')) {
						obj = document.createElement('img');
					} else if (type.startsWith('video/')) {
						obj = document.createElement('video');
						obj.controls = true;
					} else if (type.startsWith('audio/')) {
						obj = document.createElement('audio');
						obj.controls = true;
					} else {
						body = response_content;
						break;
					}
					obj.src = url;
					//body = xover.xml.createFragment(obj);
					body = obj;
					break;
				default:
					body = new Text(response_content);
					Object.defineProperty(response, 'json', {
						value: null
					});
			}

			if (body instanceof Object) {
				let url = response.url || request.url;
				Object.defineProperty(body, 'url', {
					get: function () {
						return url;
					}
				});
				Object.defineProperty(body, 'href', {
					get: function () {
						return url.href
					}
				});
			}

			if (body instanceof Document) {
				Object.defineProperty(response, 'document', {
					get: function () {
						return body;
					}
				});
				Object.defineProperty(body, 'request', {
					get: function () {
						return request;
					}
				});
				for (let prop of ['headers']) {
					Object.defineProperty(body, prop, {
						get: function () {
							return response[prop];
						},
						set: function (input) {
							return response[prop] = input;
						}
					})
				}
				let __document = body;
				for (let prop of ['$', '$$', 'cloneNode', 'normalizeNamespaces', 'contains', 'querySelector', 'querySelectorAll', 'selectSingleNode', 'selectNodes', 'select', 'single', 'selectFirst', 'evaluate', 'getStylesheets', 'createProcessingInstruction', 'firstElementChild', 'insertBefore', 'resolveNS']) {
					let prop_desc = Object.getPropertyDescriptor(__document, prop);
					if (!prop_desc) {
						continue
					} else if (prop_desc.value) {
						Object.defineProperty(self, prop, {
							value: function () { return __document[prop].apply(__document, arguments) }
							, enumerable: true, configurable: false
						});
					} else if (prop_desc.get) {
						Object.defineProperty(self, prop, {
							get: function () { return __document[prop] }
							, enumerable: true, configurable: false
						});
					}
				}
			}

			if (instanceOf.call(body, Document)) {
				Object.defineProperty(response, 'documentElement', {
					get: function () {
						return body.documentElement;
					}
				});
			}
			if (typeof (body) === 'object') {
				for (let prop of ['storeKey', 'modifiedDate', 'lastModifiedDate']) {
					Object.defineProperty(body, prop, {
						value: response[prop]
						, enumerable: false
						, configurable: true
						, writable: true
					})
				}
			}
			return body;
		}
	});
	Object.defineProperty(response, 'body', {
		get: function () {
			return body === undefined ? processingBody ||= self.processBody() : body;
		}
	});
	Object.setPrototypeOf(response, this);
	return response;
}
xover.Response.prototype = Object.create(Response.prototype);

Object.defineProperty(xover.Response.prototype, 'tags', {
	get: function () {
		return this.request.tags;
	}
})

Object.defineProperty(xover.Response.prototype, 'target', {
	get: function () {
		return this.request.target;
	}
})

xover.QUERI = function (href) {
	function encodeValue(value) {
		if (!value) return value;
		value = value.replace(/%/g, '%25');
		return value
	}
	class Predicate extends URLSearchParams {
		constructor(queryString) {
			super(queryString);
		}
		append(name, value) {
			value = encodeValue(value);
			if (value === undefined) {
				url.searchParams.delete(name)
			} else {
				url.searchParams.append(name, value)
			}
		}
		set(name, value) {
			value = encodeValue(value);
			url.searchParams.set(name, value)
		}
		delete(name) {
			url.searchParams.delete(name)
		}
	};
	class Fields {
		constructor(json) {
			let proxy = new Proxy(json, {
				get(self, key) {
					if (self.hasOwnProperty(key)) {
						return self[key];
					}
					return undefined; // or delegate to another object
				}, set(self, key, value) {
					if (value === undefined) {
						delete self[key];
					} else {
						self[key] = value;
					}
					headers.set("fields", new URLSearchParams(Object.entries(self)))
					url.hash = `#${new URLSearchParams(headers.entries()).toString()}`
				}, deleteProperty: function (self, key) {
					delete self[key];
					url.hash = `#${new URLSearchParams(headers.entries()).toString()}`
				}
			});

			Object.defineProperties(proxy, {
				toString: {
					value: function () {
						return new URLSearchParams(this).toString()
					}, enumerable: false, writable: false, configurable: false
				}
			});
			return proxy
		}
	}


	if (!(this instanceof xover.QUERI)) return new xover.QUERI(href);
	let ref = href;
	let fields, schema, name, mode, identity_value, primary_values, ref_node, settings = new URLSearchParams();
	href = (href instanceof Attr ? href.value : href);

	let getParts = function (key) {
		let pathname = url.pathname.replace(/^\/|\/$/g, '');
		[pathname, mode] = pathname.split(/~/);
		[pathname, identity_value] = pathname.split(/:/);
		[pathname, ref_node] = pathname.split(/@/);
		[schema = '', name = '', ...primary_values] = pathname.split(/\//);
		return { schema, name, mode, primary_values, identity_value, ref_node }
	}
	let url = xover.URL(href);
	if (!(url instanceof URL)) {
		if (url instanceof Promise)
			return url
		else
			return Promise.reject(`${href} is not a valid value for QUERI`)
	}
	let predicate = new Predicate(url.searchParams);
	let headers;
	try {
		headers = new Headers(new URLSearchParams(url.hash.replace(/^[\?#]+/, '')));
	} catch (e) {
		headers = new Headers();
	}
	parts = getParts();
	let target = new Proxy({}, {
		get: function (self, key) {
			if (parts.hasOwnProperty(key)) {
				return parts[key];
			}
			if (self.hasOwnProperty(key)) {
				return self[key];
			}
			return url[key];
		},
		set: function (self, key, value) {
			self[key] = value;
			if (key in url) {
				url[key] = value;
			}
			parts = getParts();
		}
	});

	Object.defineProperties(target, {
		fields: {
			get: function () {
				let fields = Object.fromEntries(new URLSearchParams((headers.get("fields") || '').replace(/\+/g, '%2B')).entries());
				return new Fields(fields);
			},
			set: function (input) {
				headers.set("fields", input);
				parts = getParts();
			}
		},
		predicate: {
			get: function () {
				return new Predicate(url.searchParams);
			},
			set: function (input) {
				url.search = input;
			}
		},
		headers: {
			get: function () {
				return headers;
			}
		}, toString: {
			value: function () {
				return `${url.pathname}?${url.searchParams.toString()}#${new URLSearchParams(headers.entries()).toString()}`;
			}, enumerable: false, writable: false, configurable: false
		}, update: {
			value: function () {
				if (ref instanceof Node) {
					ref.value = this.toString();
				}
			}, enumerable: false, writable: false, configurable: false
		}
	});

	Object.defineProperties(target, {
		assign: {
			value: function (attribs) {
				target.merge(attribs);
				if (ref instanceof Node) {
					ref.set(target.toString());
				} else {
					ref = target.toString();
				}
				return ref;
			}, enumerable: false, writable: false, configurable: false
		}
	});
	return target;
}

xover.qri = xover.QUERI;
xover.QRI = xover.qri;
xover.ensureSuspense = function (target) {
	if (!target || target.suspense && target.resume && target.reject) return target;
	let pending, resolve, reject;
	Object.defineProperties(target, {
		suspense: {
			get() {
				if (!pending) pending = new Promise((resolve_pending, reject_pending) => {
					resolve = resolve_pending;
					reject = reject_pending;
				});
				return pending;
			}, configurable: true
		},
		resume: {
			value(value) {
				const promise = pending, settle = resolve;
				pending = resolve = reject = undefined;
				settle?.(value);
				return promise;
			}, configurable: true
		},
		reject: {
			value(reason) {
				const promise = pending, settle = reject;
				pending = resolve = reject = undefined;
				settle?.(reason);
				return promise;
			}, configurable: true
		}
	});
	return target;
};

// Navigation parameters belong to one delivery of the seed, never to its stored URL.
// A normal-priority listener can cancel this default without cancelling beforeFetch.
function appendMissingParams(searchParams, navigation) {
	const explicit = new Set([...searchParams.keys()].map(key => key.toLowerCase()));
	for (const [name, value] of navigation) {
		if (!explicit.has(name.toLowerCase())) URLSearchParams.prototype.append.call(searchParams, name, value);
	}
}

xover.listener.on('inheritSearchParams', function ({ searchParams, navigation }) {
	appendMissingParams(searchParams, navigation);
}, { priority: -1 });

function isSeedRequest(request, target) {
	const seed = xover.site.seed;
	const source = request.source || target?.source;
	return !!seed && !!source && (source.tag === seed || source.tags?.has(seed)) &&
		(!target || target === source.document);
}

xover.Request = function (request, ...args) {
	//if (this instanceof xover.Request && request instanceof Request) {
	//    return new xover.Request(request.clone(), ...args);
	//} else
	const self = this;
	let payload = [];
	let handlers = [];
	let fn, url;
	let tag, method;
	let source = request;
	if (typeof (request) === 'string') {
		[request, method] = request.split(/\s+/).reverse();
		if (request.split(/:/)[0] == 'server') {
			if (method) args.push({ method });
			let requester = !new.target && this.hash;
			let endpoint = request.split(/:/).reverse()[0];
			if (!xover.manifest.server[endpoint]) return Promise.reject(`Endpoint "${endpoint}"${!requester ? '' : ` requested by "${requester}"`} is not configured in manifest`);
			request = new.target
				? new xover.Request(`xover.server.${endpoint}`, ...args)
				: xover.Request.call(this, `xover.server.${endpoint}`, ...args);
			return request;
		} else if (existsFunction(request)) {
			source = `function://${request}`;
		} else {
			const physicalResource = request.startsWith('~/');
			source = physicalResource
				? xover.URL(`/${request.slice(2)}`)
				: xover.manifest.sources[request];
			if (source === undefined) {
				source = `local:${request}`;
			}
		}
	} else if (typeof (request) == 'function') {
		source = request;
	} else if (instanceOf.call(request, xover.Request)) {
		source = request.url;
	} else if (instanceOf.call(request, Node)) {
		source = xover.manifest.getSource(request) || request;
	}
	if (typeof source === 'function') {
		fn = source;
		source = `function://${source.name || request}`;
	} else if (typeof source === 'string') {
		let function_name = source.replace(/^function:(?:\/\/)?/, '');
		if (source.startsWith('function:') || existsFunction(function_name)) {
			fn = eval(function_name);
			source = `function://${function_name}`;
		}
	}

	if (!source) {
		source = `function://${request}`;
		fn = function () { return null }
	}
	if (instanceOf.call(source, xover.URL)) {
		url = source;
	} else if (source.constructor === {}.constructor) {
		const settings = source["@settings"] && source["@settings"].constructor === {}.constructor
			? source["@settings"]
			: {};
		const headers = Object.entries(source)
			.filter(([key]) => key.startsWith("^"))
			.map(([key, value]) => [key.slice(1), value]);
		const sources = Object.entries(source)
			.filter(([key]) => !key.startsWith("@") && !key.startsWith("^"));
		// Inline objects have no source name; their string form is not a valid URL host.
		source = `function://${typeof request === 'string' ? request.replace(/^#/, '') : xover.cryptography.generateUUID()}`;
		fn = /*async */function (...args) {
			const requests = [];
			const requestBody = this && this.body;
			const searchParams = xover.requests?.get(this)?.url?.searchParams || url.searchParams;
			for (let [key, params] of sources) {
				if (/\bserver:[^\s]+/.test(key)) {
					const routeMatch = key.match(/^(?:(GET|HEAD|POST|PUT|DELETE|PATCH|OPTIONS|TRACE)\s+)?(.+)$/i);
					const target = routeMatch && routeMatch[2];
					const targetKey = target.slice('server:'.length);
					const query = new URLSearchParams();
					const routeHeaders = new Headers();
					for (const [parameter, value] of Object.entries(params || {})) {
						if (parameter.startsWith('^')) routeHeaders.set(parameter.slice(1), value);
						else query.set(parameter, value);
					}
					// The current source parameters override the manifest defaults.
					for (const parameter of new Set(searchParams.keys())) {
						if (parameter.startsWith('^')) {
							routeHeaders.set(parameter.slice(1), searchParams.get(parameter));
						} else {
							query.delete(parameter);
							for (const value of searchParams.getAll(parameter)) query.append(parameter, value);
						}
					}
					const delegatedArgs = [query, ...(requestBody ? [requestBody] : []), ...args];
					const method = routeMatch[1];
					if (method || [...routeHeaders].length) {
						delegatedArgs.push({ ...(method ? { method: method.toUpperCase() } : {}), headers: routeHeaders });
					}
					const targetEndpoint = xover.manifest.server[targetKey];
					if (typeof targetEndpoint !== 'string') {
						throw new Error(`Endpoint "${targetKey}" must resolve to a URL`);
					}
					const delegatedRequest = xover.Request.call(this, targetEndpoint, ...delegatedArgs);
					delegatedRequest.tags.add(`#server:${targetKey}`);
					requests.push(delegatedRequest.fetch.call(this));
					continue;
				}
				// Use the execution context, not the temporary `this` allocated by new.
				let request = xover.Request.call(this, key);
				request.parameters = params instanceof Array ? params : [params];
				for (let [setting, value] of Object.entries(settings)) {
					if (setting === "headers") continue;
					request.settings[setting] = value;
				}
				if (settings.headers) {
					for (let [header, value] of new Headers(settings.headers)) {
						request.headers.set(header, value);
					}
				}
				for (let [header, value] of headers) {
					request.headers.set(header, value);
				}
				//request.url.hash = url.hash;
				request.tags?.add(url.hash)
				requests.push(request.fetch?.apply(this, args));
			}
			//await Promise.allSettled(requests)
			return requests.length <= 1 ? requests[0] : requests;
		}
	} else if (source.constructor === [].constructor) {
		const sources = xover.json.evaluate(source);
		source = `function://${typeof request === 'string' ? request.replace(/^#/, '') : xover.cryptography.generateUUID()}`;
		fn = async function (...args) {
			let response;
			while (!response && sources.length) {
				const key = sources.shift();
				try {
					let request = new xover.Request(key, ...args)
					request.url.hash = url.hash;
					request.tags.add(url.hash)
					response = await request.fetch.apply(this, args);
				} catch (e) {
					if (sources.length && e instanceof Response && e.status === 404) continue;
					return Promise.reject(e);
				}
			}
			return response;
		}
	}
	url = url || !new.target && xover.URL.call(this, source, undefined, xover.manifest.getSettings) || new xover.URL(source, undefined, xover.manifest.getSettings);

	if (url && typeof (request) === 'string' && request[0] === "#") {
		url.hash = request
	}
	fn = fn || url.fn;
	if (typeof fn === 'function') {
		Object.defineProperty(url, 'fn', {
			value: fn,
			writable: true,
			configurable: true
		});
	}
	request = new Request(url, url.settings);
	Object.defineProperty(request, 'url', {
		value: url,
		writable: true,
		configurable: true
	});
	if (!Object.hasOwn(url, 'source')) {
		Object.defineProperty(url, 'source', {
			get: () => request.source,
			configurable: true
		});
	}
	Object.setPrototypeOf(request, xover.Request.prototype);
	Object.defineProperty(request, 'fn', {
		value: fn,
		writable: true,
		configurable: true
	});
	let login_url = xover.manifest.server && xover.manifest.server.login && xover.URL(xover.manifest.server.login);
	if (
		login_url
		&& request.url.origin === login_url.origin
		&& request.url.pathname === login_url.pathname
	) {
		request.settings.resumable = false;
	}
	if (!new.target && self instanceof xover.Request && self.handlers.length) request.handlers.merge(self.handlers || []);
	request.apply(args.slice());
	if (payload.length) {
		if (url.method === 'POST' || payload.some(item => instanceOf.call(item, XMLDocument, Document, File, Blob, FormData))) {
			url.method = 'POST';
			self.body = payload;
		}
		for (let item of payload.filter(item => [URLSearchParams].includes(item.constructor))) {
			for (let [key, value] of [...new URLSearchParams(item).entries()]) {
				url.searchParams.append(key, value);
			}
		}
	}
	//url.hash = tag_string.replace(source, '');//(xover.manifest.server[source.replace(/^server:/, '')] || source)
	////if (location.origin == url.origin) { //xover.URL automatically supports ?searchParams to come after or before hash;
	let [hash, searchParams = ''] = url.hash.split("?");
	//url.hash = hash;
	for (let [key, value] of new URLSearchParams(searchParams).entries()) {
		url.searchParams.set(key, value)
	}
	if (request.method == 'POST' && ((event || {}).srcElement || {}).closest) {
		const form = event.srcElement.closest('form');
		if (form && !form.getAttribute('action')) {
			form.setAttributeNS(null, 'action', 'javascript:void(0);'); //Esto corrige comportamiento indeseado en los post cuando el formulario no tiene action
		}
	}
	//request_headers = request_headers || new Headers();

	Object.defineProperty(request, `fetch`, {
		writable: true, configurable: false, enumerable: false,
		value: function (...args) {
			//let caller = url.requests.get(url) || null;
			let target = instanceOf.call(this, xover.Request) ? this.target : this;
			try {
				if (request.fetching) return request.fetching;
				request.target = target;
				if (!request.source && target instanceof Node) request.source = target.source;
				if (target && !(target instanceof xover.Request)) {
					xover.requests.set(target, request);
					request.url.requests.set(target, request);
					const source_url = request.source && request.source.url;
					if (source_url && source_url !== request.url) source_url.requests.set(target, request);
				}
				args = xover.json.evaluate(args);
				xover.json.combine.call(request.settings, xover.manifest.getSettings(request));
				request.arguments = args.slice();
				request.apply(args);
				let resolve_fetching, reject_fetching;
				request.fetching = new Promise((resolve, reject) => {
					resolve_fetching = resolve;
					reject_fetching = reject;
				});
				request.state = "pending";
				let cloned_request, appliedHref;
				// Function-backed requests never materialize a native Request.  The
				// effective headers still belong to the accumulated xover request.
				const getRequestHeaders = () => cloned_request?.headers
					|| request.headers
					|| new Headers(request.settings?.headers || {});
				let run_attempt = () => Promise.resolve().then(async () => {
					const url = request.url;
					appliedHref = undefined;
					if (target instanceof Comment && target.parentNode instanceof Document) {
						const previous_target = target;
						target = target.parentNode;
						if (xover.requests.get(previous_target) === request) xover.requests.delete(previous_target);
						if (request.url.requests.get(previous_target) === request) request.url.requests.delete(previous_target);
						const source_url = request.source && request.source.url;
						if (source_url && source_url !== request.url && source_url.requests.get(previous_target) === request) source_url.requests.delete(previous_target);
						target.request = request;
						request.target = target;
						xover.requests.set(target, request);
						request.url.requests.set(target, request);
						if (source_url && source_url !== request.url) source_url.requests.set(target, request);
					}
					let parameters = request.parameters//xover.json.evaluate.call(request.target, request.parameters);
					if (typeof request.fn === 'function') {/*TODO: Revisar este cambio de la IA*/
						// Restore the saved logical store before invoking its delegated requests.
						const lookupHref = url.href;
						const cache = request.settings.cache || request.cache;
						const stored = !(location.search && isSeedRequest(request, target)) && !xover.session.disableCache && !['no-store', 'reload'].includes(cache)
							&& await (await xover.storehouse.sources).get(request);
						const expiry = (new URLSearchParams(request.headers.get('cache-control') || {}).get('max-age') || 0) * 1000;
						if (stored && (!expiry || Date.now() - stored.lastModified < expiry)) {
							appliedHref = lookupHref;
							const response = new xover.Response(new Response(stored, { headers: { 'Cache-Control': 'no-store' } }), request);
							request.response = response;
							const result = await response.body;
							const fetched = new xover.listener.Event('fetch', { body: response.body, document: response.document, json: response.json, result, url, response, request, target }, response);
							window.dispatchEvent(fetched);
							if (fetched.detail.returnValue instanceof Error) throw fetched.detail.returnValue;
							return fetched.detail.returnValue || result;
						}
						appliedHref = url.href;
						return request.fn.apply(target, instanceOf.call(parameters, Array) ? parameters : [parameters]);
					}
					if (url.protocol === 'function:') {
						return Promise.reject(new TypeError(`No function is associated with ${url}`));
					}
					const settings = request.settings;
					let source = request.source || target && target.source;
					let contract = request.contract || source?.contract || null;
					// A contract-enabled endpoint must be inspected before its first data
					// request. URL.getContract caches the result per URL, while Source keeps
					// the resolved contract available to its related requests.
					if (settings.contract === true && !contract) {
						contract = await url.getContract();
						source?.setContract?.(contract);
					}

					//if (instanceOf.call(self, xover.Request)) {
					//	debugger
					//}
					parameters = args;

					//if (typeof (source) == 'string' && source.replace(/^server:/, '') in xover.server || existsFunction(source)) {
					if (parameters.constructor === {}.constructor) {
						////let url = new xover.URL(tag_string.replace(/^#/, ''));
						//for (let [key, value] of url.searchParams.entries()) {
						//    parameters[key] = value
						//}
						for (let [key, value] of Object.entries(parameters)) {
							if (key[0] == '^') {
								url.settings.headers.set(key.slice(1), value);
								//url.searchParams.delete(key) // remove on fetch
								delete parameters[key]
							}/* else if (!(url.searchParams.has(key))) {
                            url.searchParams.set(key, value)
                        }*/
						}

						//    parameters = [parameters]
						////} else if (parameters.length) {
						////    for (let param of parameters) {
						////        if (param && param.constructor == {}.constructor) {
						////            param = JSON.stringify(param)
						////        }
						////        url.searchParams.append("@", param)
						////    }
					}
					if (args.length) {
						console.warn(`xover.Request.fetch: Extra arguments are being ignored`);
					}
					xover.requests.suspended.add(request);
					const payload = (args[0] || {}).body || args.length && args || request.body
					if (payload && payload.length) {
						request.settings.method = 'POST'
						let pending = [];
						for (let item of payload) {
							if (item instanceof XMLDocument) {
								item.selectNodes(".//@*[starts-with(.,'blob:')]").filter(node => node && (!node.namespaceURI || node.namespaceURI.indexOf('http://panax.io/state') == -1)).map(node => { pending.push(xover.server.uploadFile(node)) })
							}
						}
						if (pending.length) {
							await Promise.all(pending);
						}
					} else if (payload) {
						request.settings.method = 'POST'
					} else if (args.length && args[0]) {
						request.body.push(args[0]);
					}
					request.contract = contract;

					const seedRequest = isSeedRequest(request, target);
					const outgoing = seedRequest ? url.clone() : url;
					const hash = url.hash;
					try {
						if (seedRequest) {
							// Physical source keys are normalized to their pathname. Restore the
							// seed's declared query only on this outgoing copy.
							const declared = xover.manifest.getSource(xover.manifest.getSourceKey(xover.site.seed));
							if (typeof declared === 'string' && declared.includes('?')) {
								const configured = xover.URL(declared);
								if (configured.origin === outgoing.origin && configured.pathname === outgoing.pathname) {
									appendMissingParams(outgoing.searchParams, configured.searchParams);
								}
							}
							request.url = outgoing;
							const inherit = new xover.listener.Event('inheritSearchParams', {
								url: outgoing, searchParams: outgoing.searchParams, navigation: new URLSearchParams(location.search),
								target, tags: request.tags, source
							}, request);
							window.dispatchEvent(inherit);
							await inherit.detail.returnValue;
						}
						const before = new xover.listener.Event('beforeFetch', {
							document: instanceOf.call(target, Document) ? target : null, target, tags: request.tags,
							parameters: request.parameters, settings: outgoing.settings, searchParams: outgoing.searchParams,
							href: outgoing.href, localpath: outgoing.localpath, pathname: outgoing.pathname,
							resource: outgoing.resource, hash: outgoing.hash, url: outgoing, args
						}, request);
						window.dispatchEvent(before);
						await before.detail.returnValue;
						if (before.cancelBubble || before.defaultPrevented) return;
						cloned_request = await request.clone(xover.json.evaluate);
					} finally {
						if (seedRequest) request.url = url;
					}
					const transientQuery = seedRequest && outgoing.search !== url.search;
					const sentURL = xover.URL(cloned_request.url);
					sentURL.hash = hash;
					appliedHref = transientQuery ? url.href : sentURL.href;
					if (contract?.type) cloned_request.headers.set('X-Contract-Type', contract.type);
					if (contract?.routine) cloned_request.headers.set('X-Contract-Routine', contract.routine);
					if (contract?.id) cloned_request.headers.set('X-Contract-Id', contract.id);
					request.updateProgress(0);
					let stored_document, original_response;
					let expiry = (new URLSearchParams(cloned_request.headers.get("cache-control") || {}).get("max-age") || 0) * 1000
					//if (expiry) {
					let storehouse = await xover.storehouse.sources;
					stored_document = !transientQuery && !xover.session.disableCache && !['no-store', 'reload'].includes(cloned_request.cache) && await storehouse.get(request);
					if (stored_document && (!expiry || !stored_document.lastModifiedDate || (Date.now() - stored_document.lastModifiedDate) < expiry)) {
						original_response = new Response(stored_document, { headers: { "Cache-Control": "no-store" } })
						Object.defineProperties(original_response, {
							"storeKey": { value: stored_document.key }
							, "lastModifiedDate": { value: stored_document.lastModifiedDate }
							, "lastModified": { value: stored_document.lastModified }
							, "size": { value: stored_document.size }
						})
					}
					//}
					if (settings.progress instanceof HTMLElement) {
						settings.progress.value = 0;
					}

					const controller = new AbortController();
					if (!original_response && request.protocol === 'local:'/* && request.hash*/) {
						return new xover.Response(xover.sources.defaults[request.hash] || new Comment("ack:no-content"), request);
					} else if (!original_response) {
						request.controller = controller;
						const { signal } = controller;

						signal.addEventListener('abort', () => {
							let response = new Response(null, { status: 499, statusText: "" });
							Object.defineProperty(request, 'response', {
								value: response,
								configurable: true,
								writable: false,
								enumerable: false
							});
							window.dispatchEvent(new xover.listener.Event('abort', { url, request }, request));
						}, { once: true });
						request.url = url;

						stored_document = null;
						try {
							if (url.pathname === '/' && !url.search) console.debug('XOver: fetching the site root without query parameters');
							original_response = await fetch(cloned_request, { signal });
						} catch (e) {
							if (e.name === 'AbortError') {
								return Promise.reject(e);
							}
							if (e instanceof TypeError) {
								e.name = 'NetworkError';
								e.url = url;
								e.message = `Error al intentar acceder a: ${url}`;
							}
							return Promise.reject(e);
						}
					}

					if (!original_response && !controller.signal.aborted) return Promise.reject(`No response for ${url}!`);

					let response = new xover.Response(original_response, request, transientQuery);
					Object.defineProperty(request, 'response', {
						value: response,
						configurable: true,
						writable: false,
						enumerable: false
					});
					let return_value;
					return_value = await response.body;
					if (response.ok && !["opaque"].includes(response.type)) {
						let fetch_event = new xover.listener.Event('fetch', { body: response.body, document: response.document, json: response.json, result: return_value, url: response.url, response, request, target }, response); //document: return_value, tag: tag_string, settings: url.settings, href: url.href, localpath: url.localpath, pathname: url.pathname, resource: url.hash, url
						window.dispatchEvent(fetch_event);
						if (fetch_event.detail.returnValue instanceof Error) {
							return Promise.reject(fetch_event.detail.returnValue);
						}
						return_value = fetch_event.detail.returnValue || return_value;
					}
					Object.defineProperty(response, 'request', {
						value: cloned_request,
						configurable: true,
						writable: false,
						enumerable: false
					});

					const refs = !stored_document && return_value instanceof Document && return_value.selectNodes("//xsl:import/@href|//xsl:include/@href|//xsl:*//html:link/@href|//xsl:*//html:script/@src|//processing-instruction()|//@xo-store[contains(.,'.')]|//@xo-stylesheet[contains(.,'.')]|//@xo-source[contains(.,'.')]") || [];
					refs.forEach(node => { //urls are interpreted to
						let href = `${node.href || node}`;
						if (href[0] === '#' || /[{}]/.test(href)) return;
						const physicalResource = href.startsWith('~/');
						const resourceRelative = /^\.\.?[\\/]/.test(href);
						const resourceBase =
							(response.headers.get("resource-base") || "remote")
								.toLowerCase();

						const useLocal =
							physicalResource
							|| !resourceRelative && resourceBase === "local";

						let url = xover.URL(
							physicalResource ? `/${href.slice(2)}` : href,
							useLocal ? '' : response.url
						);
						// Resource-Base defines the base for unqualified references.
						// "~/" always selects a physical local resource and bypasses manifest aliases.
						// "./" and "../" always resolve against the resource containing the reference.
						let new_href = physicalResource
							? `~/${url.pathname.replace(/^[\\/]+/, '')}${url.search}${url.hash}`
							: url.href;//Permite que descargue correctamente los templates, pues con documentos vacíos creados, no se tiene referencia de la URL actual (devuelve about:blank). Con esto se corrige
						if (href != new_href) {
							if (node instanceof ProcessingInstruction) {
								node.href = new_href;
							} else {
								node.set(new_href);
							}
						}
					});

					if ((getRequestHeaders().get('Accept') || '').toLowerCase().indexOf("xml") != -1 && (response.headers.get('Content-Type') || '').toLowerCase().indexOf("json") != -1) {
						return_value = xover.xml.fromJSON(return_value);
					}

					//let manifest_settings = xover.manifest.getSettings(response, "stylesheets");
					//!stored_document && return_value instanceof XMLDocument && manifest_settings.reverse().map(stylesheet => { //Removed this part. It should be added by the store
					//    return_value.addStylesheet(stylesheet);
					//});
					//window.dispatchEvent(new xover.listener.Event(`response`, { request }, response)); 

					if (response.status == 401) {
						xover.session[`${response.host}:status`] = 'unauthorized';
					}
					if (!response.ok && (typeof (settings.rejectCodes) == 'number' && response.status >= settings.rejectCodes || settings.rejectCodes instanceof Array && settings.rejectCodes.includes(response.status))) {
						return Promise.reject(response);
					}
					if (response.status == 204) {
						return_value = new Comment("ack:no-content");
					}
					//if (response.status == 204) {
					//    return Promise.reject(response);
					//} else if ([409, 449, 503].includes(response.status)) {
					//    return Promise.reject(response);
					//} else if (
					//    (request.headers.get("Accept") || "").indexOf("*/*") != -1 ||
					//    xover.mimeTypes[response.bodyType] == request.headers.get("Accept") ||
					//    (request.headers.get("Accept") || "").replace("text/plain", "text").indexOf(body.type) != -1 ||
					//    (request.headers.get("Accept") || "").replace("text/plain", "text").indexOf(response.bodyType) != -1) {
					//    return Promise.resolve(response);
					//} else if (response.bodyType == 'html' && body instanceof DocumentFragment) {
					//    xover.dom.createDialog(body);
					//}
					//return Promise.reject(response);
					if (response.ok) {
						for (let handler of request.handlers) {
							let result = handler.call(target, return_value, response, request);
							return_value = result === undefined ? return_value : result;
						}
						if (response.status == 204) {
							return Promise.reject(response);
						} else if ([409, 449, 503].includes(response.status)) {
							return Promise.reject(response);
						} else if (
							(getRequestHeaders().get("Accept") || "*/*").indexOf("*/*") != -1 ||
							(getRequestHeaders().get("Accept") || "").split(/\s*,\s*/g).includes(response.headers.get("content-type")) ||
							xover.mimeTypes[response.bodyType] == getRequestHeaders().get("Accept") ||
							(getRequestHeaders().get("Accept") || "").replace("text/plain", "text").indexOf(return_value.type) != -1 ||
							(getRequestHeaders().get("Accept") || "").replace("text/plain", "text").indexOf(response.bodyType) != -1) {

							return Promise.resolve(return_value);
						} else {
							return Promise.reject(response);
						}
					} else {
						return Promise.reject(response);
					}
					return Promise.resolve(return_value);
				}).then(async response => {
					if (!target || response === target) return response;
					let accept = getRequestHeaders().get("Accept") || '*';
					let node_expected = accept.match(/xml|xsl/i);
					let html_expected = accept.match(/html/i);
					let json_expected = accept.match(/json/i);
					if (json_expected && typeof (response) == 'string') {
						response = xover.json.tryParse(response)
					}
					// Here goes logic for non-node targets, like functions or other handlers that expect the raw response
					if (!(target instanceof Node)) return response;
					if (response instanceof Response) {
						let body_content = await response.body;
						if (body_content instanceof Node) {
							response = body_content;
						} else {
							try {
								response = await xover.xml.createDocument(body_content)
							} catch (e) {
								return Promise.reject(e)
							}
						}
					}
					if (!(response instanceof Node) && node_expected && xover.json.isValid(response)) {
						response = xover.xml.fromJSON(response);
					}
					if (response == null) {
						response = top.document.createComment("ack:empty");
					}
					if (node_expected && !(response instanceof Node)) {
						response = top.document.createTextNode(response)
					}
					if (!(response instanceof Node) || response instanceof Text) {
						response = new DOMParser().parseFromString(response, 'text/html');
						response = response.querySelector('html > body');
						response && response.ownerDocument.documentElement.replaceWith(response);
					}
					//let old = document.cloneNode(true);
					if (target.nodeType === Node.DOCUMENT_NODE && instanceOf.call(response, Document, DocumentFragment)) {
						target.globals.append(...response.queryChildrenAll(`link,script,style`));
					}
					if (target instanceof Node && response instanceof Node) {
						let replace_method = target.nodeType == Node.DOCUMENT_NODE || target.nodeType == Node.DOCUMENT_FRAGMENT_NODE ? 'replaceContent' : 'replaceWith';
						if (response.nodeType == Node.DOCUMENT_NODE || response.nodeType == Node.DOCUMENT_FRAGMENT_NODE) {
							target[replace_method](...response.childNodes);
						} else {
							target[replace_method](response);
						}
					}

					let document = target.nodeType == Node.DOCUMENT_NODE || target.nodeType == Node.DOCUMENT_FRAGMENT_NODE ? target : target.ownerDocument;
					//if (html_expected && instanceOf.call(response, Document, DocumentFragment)) {
					//	target.replaceBy(response);
					//} else {
					//	target.replaceContent(response);
					//}
					for (let prop of ['storeKey', 'modifiedDate', 'lastModifiedDate']) {
						if (response[prop] == undefined) {
							delete document[prop];
						} else {
							Object.defineProperty(document, prop, {
								value: response[prop],
								enumerable: false,
								configurable: true,
								writable: true
							});
						}
					}
					return target
				}).catch((e) => {
					if (!e || e instanceof TypeError || e.name === 'AbortError') {
						return Promise.reject(e)
					}
					let response = e instanceof Response ? e : null;
					let { url } = request;
					let { document = e instanceof Document && e || null, body, json } = (e instanceof Response ? e : {});

					if (instanceOf.call(target, Node) && e instanceof Response) {
						let content = window.document.createComment(`ack:${e.statusText || xover.messages[e.status] || "Status " + e.status}`);
						if (![499, 404].includes(e.status) && e.status >= 400 && document) {
							document.observe()
							if (e.status == 412 && document instanceof Node) {
								xover.ensureSuspense(response);
								content.sentinel = response;
								content.source = this.source;
							}
						}
						let replace_method = target.nodeType == Node.DOCUMENT_NODE || target.nodeType == Node.DOCUMENT_FRAGMENT_NODE ? 'replaceContent' : 'replaceWith';
						if (content.nodeType == Node.DOCUMENT_NODE || content.nodeType == Node.DOCUMENT_FRAGMENT_NODE) {
							target[replace_method](...content.childNodes);
						} else {
							target[replace_method](content);
						}
					}
					return Promise.reject(e);
				});
				Object.defineProperty(request, `resume`, {
					writable: true, configurable: true, enumerable: false,
					value: function () {
						if (request.state === "resolved" || request.state === "rejected") return request.fetching;
						if (request.attempting) return request.fetching;
						request.state = "fetching";
						request.attempting = run_attempt().then(result => {
							if (appliedHref !== undefined) {
								request.url.appliedHref = appliedHref;
							}
							request.state = "resolved";
							resolve_fetching(result);
						}).catch(async failure => {
							let response = failure instanceof Response ? failure : request.response;
							let resumable_statuses = request.settings.resumable;
							resumable_statuses = resumable_statuses === false
								? []
								: resumable_statuses instanceof Array
									? resumable_statuses
									: xover.statusCodes.resumable;
							let failure_event = new xover.listener.Event('failure', {
								url, request, response, error: failure,
								settings: request.settings,
								status: response && response.status,
								statusText: response && response.statusText,
								sentinel: target instanceof Comment ? target : null,
								statusCodes: {
									ignored: [...xover.statusCodes.ignored],
									resumable: [...resumable_statuses]
								}
							}, response || request);
							window.dispatchEvent(failure_event);
							try {
								await failure_event.detail.returnValue;
							} catch (listener_error) {
								request.state = "rejected";
								reject_fetching(listener_error);
								return;
							}
							if (!request.controller?.signal?.aborted && (failure_event.defaultPrevented || failure_event.cancelBubble)) {
								request.state = "suspended";
								xover.requests.suspended.add(request);
								return;
							}
							request.state = "rejected";
							reject_fetching(failure);
						}).finally(() => {
							delete request.attempting;
						});
						return request.fetching;
					}
				});
				request.resume();
				return request.fetching;
			} finally {
				Promise.allSettled([request.fetching]).then(([{ status: promise_status, value: result }]) => {
					xover.requests.suspended.delete(request);
					request.updateProgress(100);
					delete request.resume;
					delete request.fetching;
					if (request.controller?.signal?.aborted) return;
					if (promise_status !== "fulfilled") return;
					let response = request.response || { ok: true };
					window.dispatchEvent(new xover.listener.Event(`success`, {
						url, request, response, status: response.status, statusText: response.statusText, result
					}, response));
				})
			}
		}
	})
	return request;
}

xover.listener.on('abort', function ({ request }) {
	request.updateProgress(100)
})

xover.Request.prototype = Object.create(Request.prototype);
//for (let prop of ['method', 'headers', 'body', 'mode', 'credentials', 'cache', 'redirect', 'referrer', 'integrity', 'keepalive', 'signal']) {
//    Object.defineProperty(xover.Request.prototype, prop, {
//        get: function () {
//            if (!Object.hasOwnProperty(this, prop)) {
//                Object.defineProperty(this, prop, {
//                    value: input
//                    , writable: true
//                })
//            }
//            return this.settings[prop];
//        },
//        set: function (input) {
//            return this.settings[prop] = input;
//        }
//    })
//}

for (let prop of ['method', 'headers', 'body', 'mode', 'credentials', 'cache', 'redirect', 'referrer', 'integrity', 'keepalive', 'signal']) {
	Request[prop] = Object.getOwnPropertyDescriptor(Request.prototype, prop);
	Object.defineProperty(xover.Request.prototype, prop, {
		get: function () {
			if (Object.hasOwnProperty(this, prop)) {
				return this[prop];
			}
			return Object.prototype.hasOwnProperty.call(this.settings, prop) ? this.settings[prop] : Request[prop].get.call(this);
		},
		set: function (value) {
			this.settings[prop] = value;
		}
	})
}

xover.Tags = class extends Set {
	normalize(value) {
		if (typeof value !== 'string') return value;

		value = '#' + value.replace(/^#/, '').split(/#|\?/)[0];

		return xover.sources.caseSensitive
			? value
			: value.toLowerCase();
	}

	add(value) {
		return super.add(this.normalize(value));
	}

	has(value) {
		return super.has(this.normalize(value));
	}

	delete(value) {
		return super.delete(this.normalize(value));
	}
};

Object.defineProperty(xover.Request.prototype, 'tags', {
	get: function () {
		let tags = new xover.Tags();

		if (!Object.hasOwnProperty.call(this, "tags")) {
			Object.defineProperty(this, 'tags', {
				get: function () {
					let hash = this.tag;
					hash && tags.add(hash);
					return tags;
				},
				configurable: true
			});
		}

		return tags;
	},
	configurable: true
});

Object.defineProperty(xover.Request.prototype, 'handlers', {
	get: function () {
		let handlers = [];
		if (!Object.hasOwnProperty(this, "handlers")) {
			Object.defineProperty(this, 'handlers', {
				get: function () {
					return handlers;
				}
			})
		}
		return this.handlers;
	}
})

//Object.defineProperty(xover.Request.prototype, 'body', {
//    get: function () {
//        if (!Object.hasOwnProperty(this, "body")) {
//            return null
//        }
//        return JSON.stringify(this.body || '');
//    }, set: function (input) {
//        if (input && input.constructor === {}.constructor) {
//            //this.search = new SearchParams(input)
//            input = JSON.stringify(input)
//        }
//        Object.defineProperty(this, 'body', {
//            value: input
//            , writable: true
//        })
//    }
//})

Object.defineProperty(Set.prototype, 'union', {
	value: function (...iterable) {
		for (let item of iterable.flat(Infinity)) {
			this.add(item);
		}
		return this;
	}
})

for (let prop of ['hash', 'host', 'hostname', 'href', 'origin', 'parameters', 'password', 'pathname', 'port', 'protocol', 'resource', 'search', 'searchParams', 'username']) {
	Object.defineProperty(xover.Request.prototype, prop, {
		get: function () {
			return this.url[prop];
		},
		set: function (input) {
			return this.url[prop] = input;
		}
	})
}

Object.defineProperty(xover.Request.prototype, 'trackers', {
	get: function () {
		const trackers = new Set();
		if (!Object.hasOwnProperty(this, 'trackers')) {
			Object.defineProperty(this, 'trackers', {
				value: trackers
			})
		}
		return this.trackers;
	}
})
Object.defineProperty(xover.Request.prototype, 'abort', {
	value: function (reason) {
		if (this.controller) {
			this.controller.abort(reason);
			return true;
		}
		// A function-backed request delegates the actual HTTP work to another
		// request for the same target.  Its own request has no controller.
		let active_request = this.target && xover.requests.get(this.target);
		if (active_request && active_request !== this && typeof active_request.abort === 'function') {
			return active_request.abort(reason);
		}
		return false;
	},
	writable: true,
	configurable: true
})

Object.defineProperty(xover.Request.prototype, 'remove', {
	value: function () {
		xover.requests.suspended.delete(this);
	}
})

Object.defineProperty(xover.Request.prototype, 'updateProgress', {
	value: async function (_progress) {
		let request = this;
		let response = request.response;
		request.progress = _progress;
		let event_details = { percent: _progress, request, status: response?.status || request.status, text: response?.statusText || request.statusText, response }
		let progress_event = new xover.listener.Event('progress', event_details, request);
		window.dispatchEvent(progress_event);
		for (let tracker of [...request.trackers].flat(Infinity).filter(Boolean)) {
			try {
				tracker.observe({ attributeFilter: ["value"] })
			} catch (e) {
				console.error(e)
			}
			try {
				tracker.request = request;
				if (tracker.hasAttribute("value")) {
					tracker.value = _progress;
				}
				tracker.progress = _progress;
				let progress_event = new xover.listener.Event('progress', event_details, tracker);
				window.dispatchEvent(progress_event);
				for (let progress_bar of tracker.querySelectorAll(`progress,[role=progress][value]`)) {
					if (response?.status !== 499) progress_bar.classList.remove("aborted");
					progress_bar.value = _progress;
					let progress_event = new xover.listener.Event('progress', event_details, progress_bar);
					window.dispatchEvent(progress_event);
				}
			} catch (e) {
				console.error(e);
			}
		}
	}
})
Object.defineProperty(xover.Request.prototype, 'settings', {
	get: function () {
		return this.url.settings;
	}
})

Object.defineProperty(xover.Source.prototype, 'getOptions', {
	value: function (settings) {
		return this.getContract(settings);
	},
	writable: true,
	configurable: true
});

Object.defineProperty(xover.Source.prototype, 'getContract', {
	value: async function (settings) {
		return this.setContract(await this.url.getContract(settings));
	},
	writable: true,
	configurable: true
});

Object.defineProperty(xover.URL.prototype, 'getContract', {
	value: function (settings) {
		return this.getOptions(settings);
	},
	writable: true,
	configurable: true
});
Object.defineProperty(xover.Request.prototype, 'searchParameters', {
	get: function () {
		return this.url.searchParams;
	}
})
Object.defineProperty(xover.Request.prototype, 'toString', {
	value: function () {
		return this.url.toString();
	}
})
Object.defineProperty(xover.Request.prototype, 'applyManifestHeaders', {
	value: function () {
		// Keep manifest expressions unevaluated so each clone resolves them
		// against the current session, including after a subsequent login.
		let settings = xover.manifest.getSettings(this).filter(([key]) => key === 'headers');
		xover.json.combine.call(this.settings, settings);
		return this.headers;
	},
	writable: true,
	configurable: true
});
Object.defineProperty(xover.Request.prototype, 'clone', {
	value: async function (parser) {
		let { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } = this;
		//url = new xover.URL(req.url, location.origin + location.pathname.replace(/[^/]+$/, "")
		let config = { method, headers: [...headers], body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal };
		if (typeof (parser) === 'function') {
			config = parser(config);
		}
		if (config.headers instanceof Array) {
			config.headers = config.headers.filter(([, value]) => value !== undefined);
		}
		if (instanceOf.call(config.body, File)) {
			let file = config.body;
			config.body = await file.text();
			if (file.name[0] == "@") {
				config.headers = new Headers(config.headers);
				config.headers.set("x-payload-name", file.name)
				if (file.type) {
					config.headers.set("content-type", file.type)
				}
			}
		}
		return new Request(this.url, config);
	}
})
if (!Object.getOwnPropertyDescriptor(xover.Request.prototype, 'apply')) {
	Object.defineProperty(xover.Request.prototype, 'apply', {
		value: function (args) {
			const request = this;
			let endIndex = args.length - 1;
			while (endIndex >= 0 && (args[endIndex] === undefined)) {
				endIndex--;
			}
			args.splice(endIndex + 1);
			for (let i = args.length - 1; i >= 0; --i) {
				if (!args[i]) continue;
				try {
					if (typeof (args[i]) == 'function') {
						if (!request.handlers.includes(args[i])) request.handlers.push(args[i]); //Cambiar por Set
						args.splice(i, 1)
					} else if (args[i] instanceof Headers) {
						for (const [header, value] of [...args[i]]) {
							request.headers.set(header, value)
						}
						args.splice(i, 1)
					} else if (instanceOf.call(args[i], Document, File, Blob, FormData)) {
						request.body = args[i];
						args.splice(i, 1)
					} else if (args[i].constructor && instanceOf.call(args[i], URLSearchParams)) {
						const searchParams = request.searchParams;
						for (let [key, value] of args[i].entries()) {
							searchParams.set(key, value)
						}
						args.splice(i, 1)
					} else if (args[i].constructor === {}.constructor && (!Object.keys(args[i]).length || Object.keys(args[i]).some(key => ["method", "headers", "body", "mode", "credentials", "cache", "redirect", "referrer", "integrity", "keepalive", "signal", "contract"].includes(key)))) {
						//let { method, headers, body, mode, credentials, cache, redirect, referrer, integrity, keepalive, signal } = args[0];
						xover.json.combine.call(request, args[i]);
						args.splice(i, 1);
					} else {
						request.parameters = args[i]
						args.splice(i, 1);
					}
				} catch (e) {
					continue
				}
			}
		}
	})
}

xover.requests = xover.requests || new Map();
Object.defineProperty(xover.requests, "suspended", { value: new Set(), writable: true, configurable: true, enumerable: true })
xover.fetch = async function (request, ...args) {
	request = request instanceof Request && request || xover.Request.call(this, request, ...args);
	return request.fetch.call(this, ...args)
}

// Continuations belong to a position in the model, independent of navigation.
const continuationOrigins = new WeakMap();
{
	const pending = new WeakMap();
	xover.loadContinuation = async function (marker, select, options) {
		const merge = options?.merge === true;
		if (!(marker instanceof Comment) || !marker.parentElement || !marker.isConnected || marker.ownerDocument.contentType === 'text/html') {
			throw new TypeError('Expected a comment inside an XML document');
		}
		if (pending.has(marker)) return pending.get(marker);
		const parent = marker.parentNode;
		const reference = marker.data.trim();
		const queryIndex = reference.indexOf('?');
		let url, params;
		if (reference.startsWith('?')) {
			let node = marker;
			while (node && !continuationOrigins.has(node)) node = node.parentNode;
			const base = node ? continuationOrigins.get(node) : marker.ownerDocument.url;
			if (!base) throw new TypeError('A relative continuation requires a source URL');
			url = typeof base.clone === 'function' ? base.clone() : new xover.URL(base.href || base);
			params = new URLSearchParams(reference);
		} else if (reference.startsWith('#')) {
			const tag = queryIndex < 0 ? reference : reference.slice(0, queryIndex);
			url = xover.sources[tag].source.url.clone();
			params = new URLSearchParams(queryIndex < 0 ? '' : reference.slice(queryIndex));
		} else {
			const absolute = new URL(reference);
			if (!['http:', 'https:'].includes(absolute.protocol)) throw new TypeError('Expected an HTTP(S) continuation URL');
			params = absolute.searchParams;
			url = new xover.URL(absolute.href);
			if (url.origin !== location.origin) originBoundContinuations.add(url);
		}
		// Request normalizes parameters after a logical hash. The URL already
		// contains them; keeping the old suffix would overwrite this request's edits.
		if (url.hash.includes('?')) url.hash = url.hash.split('?')[0];
		// Direct HTTP requests transmit ^parameters as headers. Delegated stores
		// carry them through the logical URL until the manifest resolves the endpoint.
		for (const key of new Set(params.keys())) {
			url.searchParams.delete(key);
			if (key.startsWith('^') && !url.fn) url.settings.headers.set(key.slice(1), params.get(key));
			else for (const value of params.getAll(key)) url.searchParams.append(key, value);
		}
		const load = Promise.resolve().then(async () => {
			const context = xover.xml.createDocument();
			const request = url.request.call(context);
			const trackers = [...(options?.trackers ?? [])];
			const trackedRequests = new Set();
			const attachTrackers = fetchRequest => {
				trackedRequests.add(fetchRequest);
				for (const tracker of trackers) fetchRequest.trackers.add(tracker);
			};
			const trackDelegatedRequest = ({ detail }) => {
				if (detail?.target === context) attachTrackers(detail.request);
			};
			if (trackers.length) {
				attachTrackers(request);
				window.addEventListener('beforeFetch', trackDelegatedRequest);
			}
			try {
				// Keep the marker intact on network errors and while a request is suspended.
				const xml = await request.fetch.call(context, url.protocol === 'local:' ? undefined : { cache: 'no-store' });
				if (!(xml instanceof Document) || !xml.documentElement || xml.contentType === 'text/html') throw new TypeError('Expected an XML document');
				const content = select ? await select(xml, marker) : xml.documentElement;
				if (marker.parentNode !== parent || !marker.isConnected || marker.data.trim() !== reference) {
					throw new DOMException('The continuation changed during its request', 'AbortError');
				}
				if (!(content instanceof Element || content instanceof DocumentFragment)) throw new TypeError('Expected an element or document fragment');
				if (merge) {
					xover.xml.combine(parent, content, { merge: true, before: marker, origin: url });
					marker.remove();
				} else {
					for (const child of content instanceof DocumentFragment ? content.childNodes : [content]) continuationOrigins.set(child, url);
					marker.replaceWith(content);
				}
				return parent;
			} finally {
				if (trackers.length) {
					window.removeEventListener('beforeFetch', trackDelegatedRequest);
					for (const tracked of trackedRequests) {
						for (const tracker of trackers) tracked.trackers.delete(tracker);
					}
				}
				xover.requests.delete(context);
				url.requests.delete(context);
			}
		}).finally(() => pending.delete(marker));
		pending.set(marker, load);
		return load;
	};
}

xover.fetch.from = async function () {
	let response = await xover.fetch.apply(this, arguments);
	return response.body;
}

xover.fetch.json = async function (url, settings = {}) {
	const self = [{}.constructor, [].constructor].includes(this.constructor) ? this : {};
	if (!(url instanceof xover.URL)) {
		url = new xover.URL(url, settings);
	}
	url.settings["headers"].append("Accept", "application/json");
	if (url.resource.indexOf(".manifest") != -1) {
		url.settings["headers"].append("Accept", "application/x-ms-manifest")
	}
	try {
		let return_value = await xover.fetch.call(self, url, settings); //, ((return_value, response) => response.json || response.body && Promise.reject(response)));
		if (return_value && return_value.constructor !== {}.constructor) {
			return_value = JSON.parse(return_value);
		}
		return return_value;
	} catch (e) {
		if (e instanceof Response && e.ok) {
			console.error(`response is not a valid json`, e.body);
			return Promise.reject(new Error(`response is not a valid json`, e.url.href))
		} else {
			return Promise.reject(e)
		}
	}
}

const initializingXMLDependencies = new WeakMap();
xover.xml.initialize = async function (target) {
	const sourceDocument = instanceOf.call(target, Node) ? target : this;
	target = instanceOf.call(target, Node) ? target.cloneNode(true) : this;
	if (!instanceOf.call(target, Node)) return Promise.reject(`xover.xml.initialize: target is not a node`);
	const url = target.url;
	const imports = target.documentElement && target.documentElement.selectNodes("xsl:import/@href|xsl:include/@href|//processing-instruction()").reduce((arr, item) => { arr.push(item.href || item.value); return arr; }, []) || [];
	for (let stylesheet of target.selectNodes(`xsl:stylesheet`).filter(stylesheet => !stylesheet.hasAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns"))) {
		/*sets xhtml namespace by default */
		stylesheet = xover.xml.rebuildNS.call(stylesheet, "http://www.w3.org/1999/xhtml")
	}
	for (let stylesheet of target.selectNodes(`xsl:stylesheet[not(xsl:template[@mode="debug:name"])]/xsl:template[1]`)) {
		stylesheet.before(xover.xml.createNode(`<xsl:template xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:debug="${xover.spaces["debug"]}" priority="0" mode="debug:name" match="@*|*"><xsl:if test="position()!=1">, </xsl:if><xsl:value-of select="name()"/></xsl:template>`))
		stylesheet.before(xover.xml.createNode(`<xsl:template xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:debug="${xover.spaces["debug"]}" priority="0" mode="debug:value" match="@*|*"><xsl:if test="position()!=1">, </xsl:if><xsl:value-of select="."/></xsl:template>`))
	}
	for (let file_ref of target.selectNodes(`//xsl:value-of[starts-with(@select,"file:")]`)) {
		let param_name = file_ref.getAttribute("select").split(/:/).pop()
		let param_value = eval(`(url.${param_name.replace(/^file:/, '').replace(/-/g, '.')})`)
		file_ref.replaceWith(xover.xml.createNode(`<xsl:text xmlns:xsl="http://www.w3.org/1999/XSL/Transform">${param_value || ''}</xsl:text>`))
	}
	//if (imports.length) {
	const dependencies = initializingXMLDependencies.get(sourceDocument) || new Set();
	initializingXMLDependencies.set(sourceDocument, dependencies);
	const dependsOn = function (source, target, visited = new Set()) {
		if (source === target) return true;
		if (!source || visited.has(source)) return false;
		visited.add(source);
		return [...(initializingXMLDependencies.get(source) || [])].some(dependency => dependsOn(dependency, target, visited));
	};
	try {
		await Promise.all(imports.map(async href => {
			const importedSource = xover.sources[href];
			const sameSource = importedSource === sourceDocument
				|| importedSource && sourceDocument && importedSource.source && importedSource.source === sourceDocument.source
				|| dependsOn(importedSource, sourceDocument);
			if (sameSource) {
				const physicalHref = `~/${href.replace(/^(?:~\/|[\\/])+/, '')}`;
				const error = new Error(`Circular resource reference "${href}" resolves to an initializing source. Use "${physicalHref}" to load the physical resource without applying its manifest override.`);
				console.error(error);
				throw error;
			}
			dependencies.add(importedSource);
			try {
				await importedSource.ready;
				return importedSource;
			} finally {
				dependencies.delete(importedSource);
			}
		}));
	} finally {
		if (!dependencies.size) initializingXMLDependencies.delete(sourceDocument);
	}
	function assert(condition, message) {
		if (!condition) {
			throw new Error(message);
		}
	}
	try {
		let rejections = [];
		await target.consolidate();
		//target.selectNodes(`//xsl:template//@xo:use-attribute-sets`).remove();
		for (let param of target.selectNodes(`*/xsl:param[@name]`)) {
			xover.listener.params[param.attributes.name] = xover.listener.params[param.attributes.name] || new Set();
			xover.listener.params[param.attributes.name].add(param);
		}
		if (xover.session.debug) {
			target.selectNodes(`//xsl:*[xsl:param]`).forEach(template => {
				let param_names = [...template.selectNodes(`xsl:param/@name`).map(param => param.value)];
				try {
					assert(param_names.length == [...new Set(param_names)].length, `Los nombres de los parámetros deben ser únicos en: ${template.nodeName} ${template.selectNodes(`@*`).map(attr => `${attr.name}="${new Text(attr.value).toString()}"`).join(" ")}>`)
				} catch (e) {
					rejections.push(e)
				}
			})
		}
		if (rejections.length) {
			return Promise.reject(xover.xml.createNode(`<fieldset xmlns="http://www.w3.org/1999/xhtml"><legend>En el archivo ${url.href || url}, se encuentran los siguientes problemas: </legend><ol>${rejections.map(item => `<li>${item.href || item.url || item}${item.status == 404 ? ' - No encontrado' : ''}</li>`)}</ol></fieldset>`));
		}
	} catch (e) {
		const url = e.url || '';
		let custom_event = new xover.listener.Event('importFailure', { tag: url.toString(), url, response: e, request: url }, target);
		window.dispatchEvent(custom_event);
		if (!custom_event.defaultPrevented) {
			return Promise.reject(e);
		}
	}
	//}
	if (target.documentElement && target.documentElement.namespaceURI == 'http://www.w3.org/1999/XSL/Transform') {
		target.documentElement.set("exclude-result-prefixes", target.documentElement.attributes.toArray().filter(attr => attr.prefix == 'xmlns').map(attr => attr.localName).distinct().join(" "));
		for (let attr of [...target.documentElement.attributes].filter(attr => attr.prefix && attr.namespaceURI === "http://www.w3.org/2000/xmlns/")) {
			if (attr.localName in xover.spaces && xover.spaces[attr.localName] != attr.value) {
				//console.warn(`Prefix ${attr.localName} can't be redefined to "${attr.value}" ${instanceOf.call(url, URL) ? ` at file "${url.href}"` : ''} because it is already assigned to ${xover.spaces[attr.localName]}`)
				continue;
			}
			xover.spaces[attr.localName] = attr.value
		}
	}

	if (target.documentElement && target.selectFirst(`//xsl:template[not(@xo:id)]`)) {
		target.seed(false, `//xsl:template|//xsl:if|//xsl:for-each|//xsl:when|//xsl:otherwise`);
		const dynamic_attribute_xpath = `(xsl:attribute[xsl:if|xsl:choose|xsl:apply-templates|xsl:call-template]|xsl:choose/xsl:when/xsl:attribute|xsl:choose/xsl:otherwise/xsl:attribute|xsl:if/xsl:attribute|@*[contains(.,'{')])[not(starts-with(@name, 'xo-swap-'))]`;
		for (const el of target.selectNodes(`//html:*[not(@xo-swap)][${dynamic_attribute_xpath}]|//svg:*[not(@xo-swap)][${dynamic_attribute_xpath}]|//xsl:attribute-set[${dynamic_attribute_xpath}]`)) {//elements that has some logic over attributes
			let attributes = el.selectNodes(dynamic_attribute_xpath);
			if (el.namespaceURI === xover.spaces["xsl"]) {
				for (let attr of attributes.filter(attr => !attr.single(`preceding-sibling::xsl:attribute[@name="xo-swap-${attr.attributes["name"]}"]`))) {
					let swap_attr = attr.cloneNode(true);
					swap_attr.setAttribute("name", `xo-swap-${swap_attr.attributes["name"]}`);
					attr.before(swap_attr);
				}
			} else {
				dynamic_attributes = attributes.map(attr => `@${attr.nodeType == Node.ATTRIBUTE_NODE ? attr.nodeName : attr.getAttribute("name")}`).distinct().join(" ");
				el.setAttribute("xo-swap", dynamic_attributes)
			}
		}

		for (const el of target.selectNodes(`//xsl:template/*[not(self::xsl:* or xsl:attribute[@name="xo-stamp"]) or self::xsl:element or self::xsl:attribute[not(preceding-sibling::xsl:attribute or @name="xo-stamp")] or self::xsl:comment[not(preceding-sibling::xsl:comment or contains(text(),'<template'))]]|//xsl:template//xsl:*//html:option|//xsl:template//html:*[not(parent::html:*)]|//xsl:template//svg:*[not(ancestor::svg:*)]|//xsl:template//xsl:comment[.="debug:info"]`).filter(el => !el.selectFirst(`preceding-sibling::xsl:text|preceding-sibling::text()[normalize-space()!='']`) && !(el.previousElementSibling && el.previousElementSibling.matches(`xsl:comment[contains(.,'<template')]`)))) {
			const ancestor = el.selectNodes("ancestor::xsl:template[1]|ancestor::xsl:if[1]|ancestor::xsl:for-each[1]|ancestor::xsl:when[1]|ancestor::xsl:otherwise[1]").pop();
			let create_attribute = (el.selectSingleNode('preceding-sibling::xsl:attribute') || el.matches('xsl:attribute') || el.selectSingleNode('self::html:textarea'))
			const debug_node = xover.xml.createNode(create_attribute && `<xsl:attribute xmlns:xsl="http://www.w3.org/1999/XSL/Transform" name="xo-debug"><![CDATA[${new xover.URL(url).href}: template ${el.selectNodes(`ancestor::xsl:template[1]/@*`).map(attr => `${attr.name}="${attr.value}"`).join(" ")}]]></xsl:attribute>` || `<xsl:comment xmlns:xsl="http://www.w3.org/1999/XSL/Transform">&lt;template
scope="<xsl:value-of select="name(ancestor-or-self::*[1])"/><xsl:if test="not(self::*)"><xsl:value-of select="concat('/@',name())"/></xsl:if>"
file="${new xover.URL(url).href.replace(/&/g, '&amp;')}"
>${ancestor.localName == 'template' ? '' : `
&lt;!- -${ancestor.cloneNode().toString().replace(/ xmlns:(\w+)=(["'])([^\2]+?)\2/ig, '').replace(/>/g, '&gt;').replace(/</g, '&lt;').replace(/--/g, '- -')}- -&gt;`}
${el.selectNodes(`ancestor::xsl:template[1]/@*`).map(attr => `${attr.name}="${new Text(attr.value).toString()}"`).join(" ")} &lt;/template></xsl:comment>`);
			const ancestor_id = ancestor.getAttributeNS(xover.spaces["xover"], "id")
			const stamp_node = xover.xml.createNode(`<xsl:attribute xmlns:xsl="http://www.w3.org/1999/XSL/Transform" name="xo-stamp"><![CDATA[${ancestor_id}]]></xsl:attribute>`);
			if (stamp_node && el.nodeType === Node.ELEMENT_NODE && !el.single("ancestor-or-self::xsl:comment")) {
				if (el.matches(`xsl:attribute`)) {
					el.before(stamp_node)
				} else {
					el.prepend(stamp_node)
				}
			}
			if (el.selectSingleNode('self::xsl:comment[.="debug:info"]')) {
				el.replaceWith(debug_node)
			} else if (debug_node.selectSingleNode('self::xsl:attribute') && el.namespaceURI.indexOf('http://www.w3.org/') == 0) {
				el.prepend(debug_node)
			} else if (el.selectSingleNode('self::xsl:attribute')) {
				el.selectNodes('following-sibling::xsl:attribute').concat(el).forEach(attr => attr.before(debug_node.cloneNode(true).setAttribute("name", `xo-debug-${attr.getAttribute("name")}`)))
			} else {
				el.before(debug_node);
			}
		}
		//if (!document.documentElement.resolveNS('')) {
		//    document.documentElement.setAttributeNS(xover.spaces["xmlns"], "xmlns", xover.spaces["xhtml"])
		//}/*doesn't work properly as when declared from origin */

		/*Fixes naamespace for svg with missing xmlns*/
		for (let svg of [...target.documentElement.querySelectorAll(`svg, svg > *`)].filter(svg => !svg.attributes.xmlns && svg.namespaceURI == 'http://www.w3.org/1999/xhtml')) {
			let new_svg = window.document.createElementNS('http://www.w3.org/2000/svg', svg.nodeName);
			Array.from(svg.attributes).forEach(attr => {
				new_svg.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
			});
			new_svg.append(...svg.childNodes)
			svg.replaceWith(new_svg)
		}

		/* Preserve significant spaces*/
		for (let text of target.selectNodes(`.//text()[.!='' and normalize-space(.)='']`).filter(text => text.nextElementSibling instanceof HTMLElement && text.previousElementSibling instanceof HTMLElement && ![HTMLStyleElement, HTMLScriptElement, HTMLLinkElement].includes(text.previousElementSibling) && ![HTMLStyleElement, HTMLScriptElement, HTMLLinkElement].includes(text.nextElementSibling))) {
			text.replaceWith(xover.xml.createNode(`<xsl:text xmlns:xsl="http://www.w3.org/1999/XSL/Transform"> </xsl:text>`))
		}

		if (!target.documentElement.resolveNS('xo')) {
			target.documentElement.setAttributeNS(xover.spaces["xmlns"], "xmlns:xo", xover.spaces["xo"])
		}

		for (let el of target.selectNodes(`(//xsl:template[not(@match="/")]//html:*[not(self::html:script or self::html:style or self::html:link)]|//svg:*[not(ancestor::svg:*)])[not(@xo-source or @xo-stylesheet or @xo-store or ancestor-or-self::*[@xo-slot or @xo-scope or @xo-store])]`)) {
			el.set("xo-slot", el.getAttribute("type") == "search" ? "search:{local-name(current())}" : "{name(current()[not(self::*)])}")
		}

		for (let el of target.selectNodes(`//xsl:template[*][not(.//xsl:param/@name="xo:context") and not(.//xsl:variable/@name="xo:context")]`)) {
			el.prepend(xover.xml.createNode(`<xsl:param xmlns:xsl="http://www.w3.org/1999/XSL/Transform" name="xo:context" select="."/>`));
		}

		for (let el of target.selectNodes(`//xsl:template[xsl:param/@name="xo:context"]//xsl:apply-templates[not(xsl:with-param/@name="xo:context")]|//xsl:template[xsl:param/@name="xo:context"]//xsl:call-template[not(xsl:with-param/@name="xo:context")]`)) {
			el.prepend(xover.xml.createNode(`<xsl:with-param xmlns:xsl="http://www.w3.org/1999/XSL/Transform" name="xo:context" select="$xo:context"/>`));
		}

		for (let el of target.selectNodes(`(//xsl:*[not(@match="/")]/html:*[not(self::html:script or self::html:style or self::html:link or self::html:br or self::html:hr)]|//xsl:*/svg:*[not(ancestor::svg:*)])[not(@xo-source or @xo-stylesheet or @xo-store or @xo-scope)]`)) { //ancestor-or-self::*[@xo-scope]
			el.set("xo-scope", "{current()[not(self::*)]/../@xo:id|@xo:id}");
		}

		for (let el of target.selectNodes(`//xsl:template[not(@match="/")]//xsl:element`)) {
			el.prepend(xover.xml.createNode(`<xsl:attribute xmlns:xsl="http://www.w3.org/1999/XSL/Transform" name="xo-slot"><xsl:value-of select="name(current()[not(self::*)])"/></xsl:attribute>`));
			el.prepend(xover.xml.createNode(`<xsl:attribute name="xo-scope"><xsl:value-of select="current()[not(self::*)]/../@xo:id|@xo:id"/></xsl:attribute>`));
		}
	}
	return Promise.resolve(target)
}

xover.fetch.xml = async function (url, ...args) {
	if (!url) return null;
	if (!(url instanceof xover.URL)) {
		url = new xover.URL(url);
	}
	url.settings["headers"].append("Accept", "text/xml,application/xml,text/xsl,application/xslt+xml")

	try {
		let return_value = await xover.fetch.apply(this, [url, ...args]);
		return return_value;
	} catch (e) {
		return Promise.reject(e);
	}
}

xover.xml.rebuildNS = function (NS) {
	let target = this
	if (!(target.nodeType && target.nodeType == Node.ELEMENT_NODE)) return;
	target.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns", "http://www.w3.org/1999/xhtml");
	for (const el of target.selectNodes(`descendant-or-self::*[not(namespace-uri())]`)) {
		if (el.nodeType !== Node.ELEMENT_NODE) continue;

		const doc = el.ownerDocument;
		const newEl = doc.createElementNS(NS, el.localName);

		for (const a of [...el.attributes]) {
			newEl.setAttributeNS(a.namespaceURI, a.name, a.value);
		}

		newEl.append(...el.childNodes);

		el.replaceWith(newEl);
	}
	return target;
}

xover.xml.fromString = function (xmlString) {
	if (window.DOMParser) {
		parser = new DOMParser();
		xmlDoc = parser.parseFromString(xmlString, "text/xml");
	}
	else // Internet Explorer
	{
		xmlDoc = xover.xml.createDocument();
		xmlDoc.loadXML(xmlString);
		xmlDoc.setProperty("SelectionLanguage", "XPath");
	}
	return xmlDoc
}

xover.xml.normalizeNamespaces = function (xml) {
	if (!xml || xml instanceof HTMLDocument || xml instanceof HTMLElement) return xml;
	//Element.setAttributeNS.call(xml.documentElement, xover.spaces["xmlns"], "xmlns:xsi", xover.spaces["xsi"]);
	//return xml;
	let xsl_transform = xover.sources["xover/normalize_namespaces.xslt"];
	if (navigator.userAgent.indexOf("Firefox") != -1) {
		xsl_transform.selectNodes("//xsl:copy-of[contains(@select,'namespace::')]").remove();
	}
	return xml.transform(xsl_transform);
}

xover.xml.isValid = function (input) {
	return (input instanceof XMLDocument);
}

xover.xml.tryParse = function (input) {
	try {
		let output = xover.xml.createDocument(input, { silent: true });
		if (output === false) return false;
		return (output.getElementsByTagName('parsererror') || []).length && input || output;
	} catch (e) {
		return false;
	}
}

xover.xml.createFragment = function (content) {
	const xmlDoc = new DOMParser().parseFromString("<root/>", 'text/xml');
	const fragment = xmlDoc.createDocumentFragment();
	content = typeof (content) === 'string' && [xover.string.toHTML(content)] || content && typeof content[Symbol.iterator] === 'function' && [...content] || [];
	fragment.append(...content); //.childNodes
	return fragment;
}

xover.xml.createNode = function (xml_string, ...args) {
	let result;
	if (typeof (xml_string) == 'string') {
		result = xover.xml.createDocument.call(this, xml_string, ...args);
	} else {
		xml_string = xml_string.reduce((acc, str, i) => acc + str + (args[i] !== undefined ? args[i] : ""), "");
		result = xover.xml.createDocument.call(this, xml_string);
	}

	//result.disconnect();
	result = result.firstElementChild || result
	if (!result.prefix && result.namespaceURI && !result.attributes.xmlns) {
		result.setAttributeNS(xover.spaces["xmlns"], "xmlns", result.namespaceURI)
	}
	return result;
}

xml = xover.xml.createNode

xover.xml.encodeValue = function (value) {
	try {
		value = value === "null" && String(value) || value !== undefined && (isFinite(value) && eval(`(${value})`) || `'${value || ''}'`) || '';
	} catch (e) {
		value = value;
	}
	return value
}

xover.xml.parseValue = function (value) {
	return eval(`(${value})`)
}

xover.xml.getDifferentChildren = function (nodeA, nodeB) { //deprecated
	const placeholder_model = document.createElement("slot"); //document.createComment("ack:placeholder")
	placeholder_model.classList.add("placeholder");
	let childA = nodeA.firstElementChild || nodeA.firstChild || nodeB.firstElementChild && nodeA.appendChild(placeholder_model.cloneNode(false, { inert: true }));
	let childB = nodeB.firstElementChild || nodeB.firstChild || childA && nodeB.appendChild(placeholder_model.cloneNode(false, { inert: true }));
	let comparingNodes = [...nodeB.childNodes];

	const differentNodes = new Map();
	while (childA && childB) {
		let nextChildElementA = childA.nextElementSibling;
		let nextChildElementB = childB.nextElementSibling;

		if (childA.isMatchingNode(childB)) {
			childA = nextChildElementA;
			childB = nextChildElementB || childA && nodeB.appendChild(placeholder_model.cloneNode(false, { inert: true })) || null;
			continue;
		} else if (childA.isMatchingNode(nextChildElementB)) {
			let placeholder = placeholder_model.cloneNode(false, { inert: true });
			nodeA.insertBefore(placeholder, childA);
			differentNodes.set(placeholder, childB);
			childA = nextChildElementA;
			childB = nextChildElementB.nextElementSibling || childA && nodeB.appendChild(placeholder) || null;
			continue;
		} else if (childB.isMatchingNode(nextChildElementA)) {
			let placeholder = placeholder_model.cloneNode(false, { inert: true });
			nodeB.insertBefore(placeholder, childB);
			differentNodes.set(childA, placeholder);
			childA = nextChildElementA.nextElementSibling;
			childB = nextChildElementB || childA && nodeB.appendChild(placeholder) || null;
			continue;
		}
		differentNodes.set(childA, childB);
		//if (nextChildElementA && childA.nodeType !== (childB || {}).nodeType && nextChildElementA.nodeType === childB.nodeType
		//) {// If node types don't match but the next sibling in A matches current B node
		//    nodeB.insertBefore(placeholder_model.cloneNode(false, { inert: true }), childB);
		//} else if (!comparingNodes[1]
		//    || childA.isEqualNode(comparingNodes[1])
		//) { // If the next comparing node matches instead, insert placeholder before it
		//    nodeB.insertBefore(placeholder_model.cloneNode(false, { inert: true }), comparingNodes[1]);
		//}
		childA = nextChildElementA || nextChildElementB && nodeA.appendChild(placeholder_model.cloneNode(false, { inert: true })) || null;
		childB = nextChildElementB || nextChildElementA && nodeB.appendChild(placeholder_model.cloneNode(false, { inert: true })) || null;
	}
	return differentNodes;
}
xover.xml.normalizeChildren = function (nodeA, nodeB, options) {
	options = options || { includeText: true }

	const includeText = !!options.includeText
	const ignoreWhitespaceText = options.ignoreWhitespaceText !== false
	const placeholder_model = document.createElement("slot")
	placeholder_model.classList.add("placeholder")

	const diffs = new Map()

	Object.defineProperty(diffs, "pairs", { value: [], writable: true, configurable: true })
	Object.defineProperty(diffs, "moves", { value: [], writable: true, configurable: true })
	Object.defineProperty(diffs, "debug", { value: {}, writable: true, configurable: true })
	// A placeholder is an alignment artefact, never a tree to align.  In
	// particular, a stale placeholder from an interrupted merge must not become
	// the parent of a new one in the next merge.
	if (xover.xml.isPlaceholder(nodeA) || xover.xml.isPlaceholder(nodeB)) return diffs
	function makePlaceholder(kind) {
		if (kind === "text") return document.createTextNode("")
		if (kind === "comment") return document.createComment("xo:placeholder")
		const placeholder = placeholder_model.cloneNode(false, { inert: true })
		Object.defineProperty(placeholder, "__xo_synthetic_placeholder", { value: true })
		return placeholder
	}
	function insertPlaceholder(parent, placeholder, refNode) {
		if (xover.xml.isPlaceholder(parent)) {
			console.error("A placeholder cannot contain another placeholder", { parent, placeholder })
			return parent
		}
		try {
			if (refNode && refNode.parentNode === parent) parent.insertBefore(placeholder, refNode)
			else parent.appendChild(placeholder)
		} catch (e) {
			parent.appendChild(placeholder)
		}
		return placeholder
	}

	function isIgnorable(node) {
		if (!node) return true
		if (xover.xml.isSyntheticPlaceholder(node)) return true
		if (node.nodeType === Node.COMMENT_NODE) return true
		if (node.nodeType === Node.TEXT_NODE) {
			if (!includeText) return true
			if (ignoreWhitespaceText && !node.nodeValue.trim()) return true
		}
		return false
	}

	function nodeKind(n) {
		if (!n) return "other"
		if (n.nodeType === Node.TEXT_NODE) return "text"
		if (n.nodeType === Node.COMMENT_NODE) return "comment"
		if (n.nodeType === Node.ELEMENT_NODE) {
			if (["style", "script", "link", "meta"].includes(n.localName)) return "invisible"
		}
		return "other"
	}

	function fingerprint(n) {
		if (!n) return ""
		if (n.nodeType === Node.TEXT_NODE) return `#text:${n.nodeValue}`
		if (n.nodeType !== Node.ELEMENT_NODE) return `${n.nodeType}:${n.nodeName}`

		const name = n.localName || n.nodeName.toLowerCase()

		const xo_source = n.getAttribute("xo-source") || ""
		const xo_sheet = n.getAttribute("xo-stylesheet") || ""
		const xo_store = n.getAttribute("xo-store") || ""

		if (xo_source && xo_sheet) return `${name}|xo:${xo_source}|xs:${xo_sheet}|store:${xo_store}`
		if (xover.mode !== "modern") return `${name}|${n.id || ""}|${xo_store}|${n.getAttribute("xo-scope") || ""}|${n.getAttribute("xo-slot") || ""}`

		return n.signature
	}

	function matchKey(n) {
		if (!n) return ""
		if (n.nodeType === Node.TEXT_NODE) return `#text:${n.nodeValue}`
		if (n.nodeType === Node.COMMENT_NODE) return `#comment`
		if (n.nodeType !== Node.ELEMENT_NODE) return `${n.nodeType}:${n.nodeName}`

		const name = (n.localName || n.nodeName || "").toLowerCase()

		const id = n.id || ""
		const bind = n.getAttribute("bind") || ""
		if (id) return `${name}|id:${id}|bind:${bind}`

		const xo_slot = n.getAttribute("xo-slot") || ""
		if (xo_slot) return `${name}|slot:${xo_slot}|bind:${bind}`

		return fingerprint(n)
	}

	function matchesOrigin(a, b) {
		if (!(a && b && a.nodeType === Node.ELEMENT_NODE && b.nodeType === Node.ELEMENT_NODE)) return false
		let a_origin = a.getAttribute("xo-origin-stamp")
		let b_origin = b.getAttribute("xo-origin-stamp")
		if (!a_origin && !b_origin) return false
		a_origin = a_origin && xover.references.normalizeOriginSignature(a_origin)
		b_origin = b_origin && xover.references.normalizeOriginSignature(b_origin)
		return a_origin && a_origin === (b_origin || xover.references.originSignature.call(b))
			|| b_origin && b_origin === xover.references.originSignature.call(a)
	}

	function buildList(parent) {
		const list = []
		for (const n of [...parent.childNodes]) {
			if (isIgnorable(n)) continue
			list.push(n)
		}
		return list
	}

	function snapshot(list) {
		const meta = new Map()
		for (let i = 0; i < list.length; i++) {
			const n = list[i]
			meta.set(n, {
				fp: fingerprint(n),
				mk: matchKey(n),
				kind: nodeKind(n),
				index: i
			})
		}
		return meta
	}

	function markMove(domNode, beforeNode, afterNode, reason) {
		if (!domNode) return
		Object.defineProperty(domNode, "__xo_norm", {
			value: { type: "move", before: beforeNode || null, after: afterNode || null, reason: reason || "" },
			writable: true,
			configurable: true
		})
		diffs.moves.push(domNode)
	}

	// 1) orden real
	let rawA = buildList(nodeA)
	let rawB = buildList(nodeB)

	const metaA = snapshot(rawA)
	const metaB = snapshot(rawB)

	// 2) encontrar anclas comunes en orden real (greedy)
	const anchors = []
	let j = 0
	for (let i = 0; i < rawA.length; i++) {
		const a = rawA[i]
		const mk = (metaA.get(a) || {}).mk || ""
		let found = -1
		for (let k = j; k < rawB.length; k++) {
			const b = rawB[k]
			const mkb = (metaB.get(b) || {}).mk || ""
			if ((mk && mk === mkb) || matchesOrigin(a, b)) {
				found = k
				break
			}
		}
		if (found >= 0) {
			const b = rawB[found]
			anchors.push({ a, b, i, j: found, mk })
			j = found + 1
		}
	}

	// helper: procesa un “gap” entre anclas con la regla:
	// A-only primero (slots en B), luego B-only (slots en A)
	function processGap(aStart, aEnd, bStart, bEnd, nextAnchorA, nextAnchorB) {
		// Para A-only -> placeholders en B:
		// insertar ANTES del primer B del gap si existe, si no antes del siguiente anchorB, si no al final
		const firstBInGap = bStart < bEnd ? rawB[bStart] : null
		const refB = firstBInGap || nextAnchorB || null

		for (let i = aStart; i < aEnd; i++) {
			const a = rawA[i]
			const aMeta = metaA.get(a) || {}
			const pb = makePlaceholder(aMeta.kind || nodeKind(a))
			insertPlaceholder(nodeB, pb, refB)

			diffs.set(a, pb)
			diffs.pairs.push([a, pb])
		}

		// Para B-only -> placeholders en A:
		// (tu política pedida es que los slots queden después de los A-only en A, antes del siguiente anchorA)
		const refA = nextAnchorA || null

		for (let j = bStart; j < bEnd; j++) {
			const b = rawB[j]
			const bMeta = metaB.get(b) || {}
			const pa = makePlaceholder(bMeta.kind || nodeKind(b))
			insertPlaceholder(nodeA, pa, refA)

			diffs.set(pa, b)
			diffs.pairs.push([pa, b])
		}
	}

	// 3) recorrer: gap0, anchor0, gap1, anchor1, ..., tail gap
	let aCursor = 0
	let bCursor = 0

	for (let t = 0; t < anchors.length; t++) {
		const an = anchors[t]

		// gap antes de esta ancla
		processGap(
			aCursor,
			an.i,
			bCursor,
			an.j,
			an.a,
			an.b
		)

		// ancla
		diffs.set(an.a, an.b)
		diffs.pairs.push([an.a, an.b])

		// move best-effort (si existe en ambos pero cambió vecindario real, aquí queda como “anchor moved”)
		// (si no lo quieren, se puede quitar)
		markMove(an.a, null, null, "anchor")

		aCursor = an.i + 1
		bCursor = an.j + 1
	}

	// tail después de la última ancla
	processGap(
		aCursor,
		rawA.length,
		bCursor,
		rawB.length,
		null,
		null
	)

	diffs.debug = {
		rawA: rawA.map(n => (metaA.get(n) && metaA.get(n).mk) || n.nodeName),
		rawB: rawB.map(n => (metaB.get(n) && metaB.get(n).mk) || n.nodeName),
		rawA_fp: rawA.map(n => (metaA.get(n) && metaA.get(n).fp) || n.nodeName),
		rawB_fp: rawB.map(n => (metaB.get(n) && metaB.get(n).fp) || n.nodeName),
		anchors: anchors.map(x => x.mk)
	}

	return diffs
}

xover.xml.staticMerge = function (node1, node2, sectionPlan) {
	const isRootMerge = this !== node1;
	sectionPlan = sectionPlan || (isRootMerge && { transplants: [] });
	if (isRootMerge) xover.xml.sectionPlans.set(node2, sectionPlan);
	if (xover.xml.isPlaceholder(node1) || xover.xml.isPlaceholder(node2)) return;
	function isSection(node) {
		return node && node.nodeType === Node.ELEMENT_NODE && xover.references.isSection(node);
	}
	function isCustomComponent(node) {
		return node && node.nodeType === Node.ELEMENT_NODE && node.localName.includes('-') && !!customElements.get(node.localName);
	}
	function isLiveContent(node) {
		return isSection(node) || isCustomComponent(node);
	}
	function sectionKey(node) {
		if (isCustomComponent(node)) return [node.nodeName, node.id || '', node.getAttribute('name') || '', node.getAttribute('xo-slot') || ''].join("|");
		return [node.nodeName, node.id || '', ...["xo-source", "xo-stylesheet", "xo-store"].map(name => node.getAttribute(name) || '')].join("|");
	}
	function allSections(root) {
		return [...(root.querySelectorAll ? root.querySelectorAll('[xo-source],[xo-stylesheet],[xo-store],[xo-origin-stamp],[xo-stamp]') : [])]
			.filter(node => isLiveContent(node) || node.hasAttribute("xo-origin-stamp"));
	}
	function originStamp(node) {
		if (node.hasAttribute("xo-origin-stamp")) return xover.references.normalizeOriginSignature(node.getAttribute("xo-origin-stamp"));
		return xover.references.originSignature.call(node);
	}
	function addTransplant(current, change) {
		const renderScope = node => {
			const attr = node && (node.getAttributeNode('xo-store') || node.getAttributeNode('xo-source'));
			const source = attr && attr.source;
			return source && (source.document || source) || node && node.scope;
		};
		// An unrendered section has not selected its local xo-scope yet. Compare the
		// resolved render-input references, never the source/store attribute text.
		const isInvocation = isSection(current) && !current.hasAttribute('xo-scope')
			&& !current.hasAttribute('xo-origin-stamp')
			&& !xover.references.scopeChanged({ scope: renderScope(change) }, { scope: renderScope(current) });
		if (!isInvocation && xover.references.scopeChanged(change, current)) return;
		if (sectionPlan.transplants.some(pair => pair.current === current || pair.change === change)) return;
		sectionPlan.transplants.push({
			current,
			change,
			origin: originStamp(change),
			wasConnected: !!change.isConnected
		});
	}
	function prepareSections(current, change) {
		if (!(current && change && current.nodeType === Node.ELEMENT_NODE && change.nodeType === Node.ELEMENT_NODE)) return;
		for (let [currentChild, changeChild] of xover.xml.normalizeChildren(current, change)) {
			if (isLiveContent(currentChild) && !isLiveContent(changeChild)) addTransplant(changeChild, currentChild);
			else if (!isLiveContent(currentChild) && !isLiveContent(changeChild)) prepareSections(currentChild, changeChild);
		}
	}
	if (isRootMerge) {
		let candidates = new Map();
		let liveSections = allSections(node1);
		let originSections = liveSections.filter(node => node.hasAttribute("xo-origin-stamp"));
		let allCandidates = allSections(node2);
		for (let candidate of [node2, ...(node2.querySelectorAll ? node2.querySelectorAll("*") : [])]) {
			if (candidate.nodeType !== Node.ELEMENT_NODE || allCandidates.includes(candidate)) continue;
			if (originSections.some(live => candidate.localName === live.localName && originStamp(candidate) === originStamp(live))) allCandidates.push(candidate);
		}
		for (let candidate of allCandidates) candidates.set(sectionKey(candidate), (candidates.get(sectionKey(candidate)) || []).concat(candidate));
		for (let live of liveSections) {
			let candidate = (candidates.get(sectionKey(live)) || []).shift();
			let liveOriginStamp = originStamp(live);
			if (!candidate && liveOriginStamp) candidate = allCandidates.find(current => !sectionPlan.transplants.some(pair => pair.current === current)
				&& current.localName === live.localName && originStamp(current) === liveOriginStamp);
			if (candidate) addTransplant(candidate, live);
		}
		prepareSections(node1, node2);
	}
	// A changed scope replaces this branch in combine.  The root pass still has
	// to reserve independent sections first (for example the shell's #menu
	// invocation), so they can be moved into the replacement tree intact.
	if (!instanceOf.call(node2, HTMLTemplateElement) && xover.references.scopeChanged(node1, node2)) return;
	////if (node1.shadowRoot && !node2.shadowRoot && node1.nodeType === Node.ELEMENT_NODE
	////    && node1.getAttribute("xo-source") == node2.getAttribute("xo-source")
	////    && node1.getAttribute("xo-stylesheet") == node2.getAttribute("xo-stylesheet")
	////) {
	////    node2.encapsulate();
	////    xover.xml.staticMerge(node1.shadowRoot, node2.shadowRoot)
	////}
	//// fixes discrepancies between prop and attribute
	//if (node1.hasOwnProperty("scope") && node2.hasOwnProperty("scope") && node1.scope !== node2.scope) return;
	//for (let option of node1.querySelectorAll("input:checked:not([checked])")) {
	//    option.checked = !!option.getAttributeNode("checked")
	//}
	if (instanceOf.call(node1, HTMLSlotElement)) return;
	if (this === node1 && node1.hasAttribute("xo-stylesheet") && !isSection(node1)) {
		return node2.replaceWith(node1.cloneNode(true))
	}

	let node1_xo_source = node1.attribute["xo-source"];
	let node2_xo_source = node2.attribute["xo-source"];
	if (node1.tag != node2.tag) return false;
	let swap = document.firstElementChild.cloneNode().classList;
	if (node2.nodeType === Node.ELEMENT_NODE && node2.getAttributeNode("xo-swap")) {
		swap.value = (node1.getAttribute("xo-swap") || node2.getAttribute("xo-swap")).trim();
	}
	if (swap.contains("self::*")) return false;
	if (node1.nodeType === Node.ELEMENT_NODE && node1.nodeType === node2.nodeType && node1_xo_source == "active" && node1_xo_source != node2_xo_source && xover.sources[node1_xo_source] === xover.sources[node2_xo_source]) {
		node2.setAttribute("xo-source", "active")
	}
	if (!(
		node1.isEquivalentNode(node2)
		&& (
			node1.nodeType !== Node.ELEMENT_NODE
			|| node2.getAttribute("xo-stylesheet") == node2.getAttribute("xo-stylesheet")
			|| (xover.mode === "modern" ? xover.references.signature.call(node1.scope) == xover.references.signature.call(node2.scope) : (node1.getAttribute("xo-scope") || node2.getAttribute("xo-scope") || '')/*.replace(/^context:.* /, '')*/ == (node2.getAttribute("xo-scope") || node1.getAttribute("xo-scope") || '')/*.replace(/^context:.* /, '')*/)
			&& (node1.stamp === node2.stamp && (node1.getAttribute("id") || node2.getAttribute("id")) == (node2.getAttribute("id") || node1.getAttribute("id"))
			)
		)
	)) {
		return false;
	}
	//if (node1.nodeType !== node2.nodeType/* || node1.nodeType === Node.ELEMENT_NODE &&
	//    node1.getAttribute("xo-xsl-source") !== node2.getAttribute("xo-xsl-source")*/
	//) {
	//    return false;
	//}
	let static = document.firstElementChild.cloneNode().classList;
	if (node1.nodeType === Node.ELEMENT_NODE && node1.getAttributeNode("xo-static")) {
		static.value = node1.getAttribute("xo-static").trim() || "self::*";
	}
	if (static.contains("self::*")) {
		// `xo-static` protects live DOM, not just its serialized markup.  Cloning
		// loses third-party state (for example the iframe and handlers created by
		// Google Identity).  Move the original node into the new tree instead.
		node2.replaceWith(node1)
		return null;
	}
	node1.subscribers = node2.subscribers;

	for (let text of node2.selectNodes(`.//text()[not(ancestor::html:code) and starts-with(., '<') and substring(.,string-length(.),1)='>']`)) {
		try {
			text.replaceWith(xover.xml.createNode(text.value))
		} catch (e) {

		}
	}
	if (node1.classList && node2.classList && node1.classList.contains("xo-working")) node2.classList.add("xo-working");
	if (node1.classList && node2.classList && node1.classList.contains("xo-fetching")) node2.classList.add("xo-fetching");
	if (node1.attributes && node1.getAttribute("xo-source") != node2.getAttribute("xo-source") && xover.stores[node1.getAttribute("xo-source")] == xover.stores[node2.getAttribute("xo-source")]) {
		node2.importAttributeNode(node1.getAttributeNode("xo-source"))
	}
	if (node1.attributes && node1.getAttributeNode("xo-source") && !node2.getAttributeNode("xo-source")) {
		node2.importAttributeNode(node1.getAttributeNode("xo-source"))
	}
	if (node1.attributes && node1.getAttributeNode("xo-stylesheet") && !node2.getAttributeNode("xo-stylesheet")) {
		node2.importAttributeNode(node1.getAttributeNode("xo-stylesheet"))
	}
	if (typeof (node1.selectedOptions) != 'undefined') {//fixes selected attribute out of sync
		const selectedOptions = Array.from(node1.selectedOptions);
		for (const option of Array.from(node1.querySelectorAll("[selected]")).filter(option => selectedOptions.indexOf(option) == -1)) {
			option.removeAttribute("selected")
		}
		for (const option of selectedOptions.filter(option => !option.hasAttribute("selected"))) {
			option.setAttribute("selected", "")
		}
	}

	if (/*!(node1.contains(document.activeElement) || node1.contains("[xo-static],.xo-working,.xo-fetching")) || */!(node2.localName == 'template' || node1.nodeName.toLowerCase() == node2.nodeName.toLowerCase()) || node1.isEqualNode(node2)) return;

	if (node2.localName == 'template') {
		node2.applyAttributes(node1.attributes)
	} else if (node1.nodeType === Node.ELEMENT_NODE && !node1.cloneNode().isEqualNode(node2.cloneNode())
		//&& node1.isEquivalentNode(node2)
		//&& node1.getAttribute("xo-xsl-source") === node2.getAttribute("xo-xsl-source")
		//&& (node1.id && node1.id == node2.id
		//    || node1.localName == node2.localName && (
		//        node1.id == (node2.id || node1.id)
		//        && node1.getAttribute("xo-source") == node2.getAttribute("xo-source") //TODO: Consider seed, active, inherit 
		//        && node1.getAttribute("xo-stylesheet") == node2.getAttribute("xo-stylesheet")
		//        && (node1.getAttribute("xo-scope") || node2.getAttribute("xo-scope") || '').replace(/^context:.*/, '') == (node2.getAttribute("xo-scope") || node1.getAttribute("xo-scope") || '').replace(/^context:.*/, '')
		//    ))
	) {
		let target = node2;
		let source = node1.cloneNode();
		let static = [];
		for (let attr of [...source.attributes].filter(attr => source.hasAttribute(`xo-swap-${attr.name}`))) {
			let swap = source.getAttribute(`xo-swap-${attr.name}`) || '';
			if (["class", "style"].includes(attr.name)) {
				static = source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean).map(item => attr.value.split(/\s+/g).filter(Boolean).map(item => `${attr.name == 'class' ? '.' : ''}${item}`).join(' '));
				/*static = source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean).map(item => `.${attr.value.split(/\s+/g).filter(Boolean).map(item => `.${item}`).concat(source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean)).join(' ')}`);*/
				let new_value = attr.value.split(/\s+/).filter(item => !swap.split(/\s+/g).includes(item));
				source.setAttribute(attr.name, new_value.join(' '));
				source.removeAttribute(`xo-swap-${attr.name}`);
			} else {
			}
		}
		let swap = (source.getAttribute("xo-static") || '').split(/\s+/g).filter(Boolean).map(item => item.replace(/^-/, ''));
		for (let static_attr of [...target.closest('*').attributes].filter(attr => attr.name.indexOf(`xo-swap-`) == 0)) {
			let attr = source.getAttributeNode(`${static_attr.name.replace(/^xo-swap-/, '')}`) || {};
			if (["class", "style"].includes(attr.name)) {
				swap = static_attr.value.split(/\s+/g).filter(Boolean).map(item => `${attr.name == 'class' ? '.' : ''}${item}`);
				/*swap = source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean).map(item => `.${attr.value.split(/\s+/g).filter(Boolean).map(item => `.${item}`).concat(source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean)).join(' ')}`);*/
				//let new_value = attr.value.split(/\s+/).filter(item => !swap.split(/\s+/g).includes(item));
				//source.setAttribute(attr.name, new_value.join(' '));
				//source.removeAttribute(`xo-swap-${attr.name}`);
			}
		}
		let target_swap = `${[...target.attributes].filter(attr => attr.name.indexOf("xo-swap-") == 0).map(attr => `${attr.value.split(/\s+/g).filter(Boolean).map(item => `${attr.name.replace(/^xo-swap-/, '') === 'class' ? '.' : attr.name.replace(/^xo-swap-/, '') === 'style' ? '@' : ''}${item}`).concat(static).join(' ')}`).join(" ")}`.split(/\s+/g).distinct().filter(Boolean);

		swap = swap.filter(item => !target_swap.includes(item));
		let static_attributes = `@xo-swap @xo-store @xo-scope @xo-source @xo-stylesheet @xo-stamp @id ${(target.getAttribute("xo-swap") || '')} ${[...target.attributes].filter(attr => attr.name.indexOf("xo-swap-") == 0).map(attr => `@${attr.name} ${attr.name.replace(/^xo-swap-/, '@')} ${attr.value.split(/\s+/g).filter(Boolean).map(item => `.${item}`).concat(static).join(' ')}`).join(" ")}`.split(/\s+/g).distinct().filter(Boolean);
		target.applyAttributes(source, {
			swap
			, static: static_attributes
		}); /*What is marked as swap on target should be static and visceversa*/// ${[...target.attributes].map(attr => `@${attr.name}`).filter(attr_name => !(target.localName == 'template' && source.hasAttribute(attr_name.substring(1)))).join(' ')}
		//source.applyAttributes(...target.attributes);
	}
	if (static.length && node1.nodeName.toLowerCase() === node2.nodeName.toLowerCase()) {
		for (let attr of node1.attributes || []) {
			if (!(static.contains("@*") && !(static.contains(`-@${attr.name}`)) || static.contains(`@${attr.name}`))) continue;
			node2.importAttributeNode(attr);
		}
	}
	if (node1.nodeType === Node.ELEMENT_NODE && !instanceOf.call(node1, CustomElement)) {
		let differences = xover.xml.normalizeChildren(node1, node2);
		for (const [childA, childB] of [...differences]) {
			xover.xml.staticMerge.call(childA, childA, childB)
		}
	}
}

xover.xml.getMetaNodes = function () {
	let node = this;
	if (!(node && node.nodeType)) return [];
	if (node._metaNodes) return node._metaNodes;
	let meta_nodes = [];
	for (let sibling = node.previousSibling; sibling && sibling !== node.previousElementSibling; sibling = sibling.previousSibling) {
		if ([Node.ELEMENT_NODE, Node.COMMENT_NODE, Node.PROCESSING_INSTRUCTION_NODE].includes(sibling.nodeType)) {
			meta_nodes.unshift(sibling);
		}
	}
	return meta_nodes;
}

xover.dom.createXMLView = function (target, source) {
	let document = target.ownerDocument || window.document;
	let rendered_target = target.cloneNode();
	let code = document.createElement("code");
	code.textContent = source.stringify();
	if (target.localName === "code") {
		rendered_target.textContent = code.textContent;
	} else if (target.localName === "pre") {
		rendered_target.replaceChildren(code);
	} else {
		let pre = document.createElement("pre");
		pre.append(code);
		rendered_target.replaceChildren(pre);
	}
	return rendered_target;
}

function planXMLRecordMerge(target, incoming, before, origin, edits) {
	if (!(target instanceof Element && incoming instanceof Element) || target.ownerDocument.contentType === 'text/html' ||
		target.localName !== incoming.localName || target.namespaceURI !== incoming.namespaceURI) {
		throw new TypeError('Expected matching XML elements for a partial merge');
	}
	if (before && before.parentNode !== target) throw new TypeError('Insertion point belongs to another record');
	const id = el => el.getAttributeNS(xover.spaces.xml, 'id') || el.getAttribute('id');
	for (const ns of [null, xover.spaces.xml]) {
		const previous = target.getAttributeNS(ns, 'id'), next = incoming.getAttributeNS(ns, 'id');
		if (previous && next && previous !== next) throw new TypeError('Cannot merge records with different IDs');
	}
	const insert = (node, anchor) => {
		const copy = target.ownerDocument.importNode(node, true);
		if (origin) continuationOrigins.set(copy, origin);
		edits.push(() => target.insertBefore(copy, anchor));
	};
	for (const attr of incoming.attributes) {
		if (attr.namespaceURI === xover.spaces.xo && attr.localName === 'id') continue;
		if (target.getAttributeNS(attr.namespaceURI, attr.localName) !== attr.value) edits.push(() => target.setAttributeNS(attr.namespaceURI, attr.name, attr.value));
	}
	const name = el => (el.namespaceURI || '') + '|' + el.localName;
	const groups = new Map();
	for (const child of target.children) {
		const key = name(child);
		if (!groups.has(key)) groups.set(key, { keyed: new Map(), plain: [] });
		const group = groups.get(key);
		if (id(child)) group.keyed.set(id(child), group.keyed.has(id(child)) ? null : child);
		else group.plain.push(child);
	}
	const incomingPlain = new Map();
	const incomingKeys = new Set();
	for (const child of incoming.children) {
		const key = name(child);
		if (id(child)) {
			const childKey = JSON.stringify([key, id(child)]);
			if (incomingKeys.has(childKey)) throw new TypeError('Ambiguous child record ID');
			incomingKeys.add(childKey);
			continue;
		}
		if (!incomingPlain.has(key)) incomingPlain.set(key, []);
		incomingPlain.get(key).push(child);
	}
	for (const child of incoming.children) {
		const key = name(child), group = groups.get(key);
		if (id(child)) {
			const existing = group?.keyed.get(id(child));
			if (existing === null) throw new TypeError('Ambiguous child record ID');
			if (existing) planXMLRecordMerge(existing, child, null, origin, edits);
			else insert(child, before);
		} else if (incomingPlain.has(key)) {
			const old = group?.plain || [];
			for (const item of incomingPlain.get(key)) insert(item, old[0] || before);
			for (const item of old) edits.push(() => item.remove());
			incomingPlain.delete(key);
		}
	}
	// Scalar values replace previous text. Element-only indentation is incidental.
	const textNodes = [...incoming.childNodes].filter(node => node instanceof Text);
	if (!incoming.childElementCount && textNodes.length) {
		for (const node of [...target.childNodes]) if (node instanceof Text) edits.push(() => node.remove());
		for (const node of textNodes) insert(node, before);
	}
	for (const node of incoming.childNodes) {
		if (node instanceof Comment && ![...target.childNodes].some(old => old !== before && old instanceof Comment && old.data === node.data)) insert(node, before);
	}
}

xover.xml.combine = function (target, new_node, options) {
	if (options?.merge === true) {
		const edits = [];
		planXMLRecordMerge(target, new_node, options.before || null, options.origin, edits);
		for (const apply of edits) apply();
		return target;
	}
	if (new_node?.nodeType === Node.ATTRIBUTE_NODE) {
		const element = target.ownerElement || target;
		const rule = element.getAttributeNode('xo-swap-' + new_node.name) || new_node;
		const swap = rule.name === "xo-swap-class"
			? rule.value.split(/\s+/g).map(value => "." + value)
			: ["@" + rule.name.replace(/^xo-swap-/, '')];
		element.applyAttributes(new_node, { swap });
		return element;
	}
	if (target?.nodeType === Node.ATTRIBUTE_NODE && new_node?.nodeType === Node.ELEMENT_NODE && !new_node.hasAttribute(target.name)) {
		const element = target.ownerElement;
		element.removeAttribute(target.name);
		return element;
	}
	if (!target) return new_node || document.createComment("ack:empty");
	if (!new_node) {
		target.remove && target.remove({ silent: true });
		return target;
	}
	// An HTML body is a transport container for the content of the target.
	if (instanceOf.call(new_node, HTMLBodyElement) &&
		(target.nodeType === Node.ELEMENT_NODE || target.nodeType === Node.DOCUMENT_FRAGMENT_NODE)) {
		target.replaceChildren(...new_node.childNodes);
		return target;
	}
	if (!instanceOf.call(new_node, HTMLTemplateElement) && xover.references.scopeChanged(target, new_node)) {
		xover.xml.getMetaNodes.call(target).forEach(node => node.remove());
	target.replaceWith(...xover.xml.getMetaNodes.call(new_node), new_node);
		return new_node;
	}
	//if (target.nodeType === Node.ELEMENT_NODE && new_node.nodeType === Node.ELEMENT_NODE && !target.staticAttributes && target.hasAttributes() && (
	//    target.hasAttribute("xo-source") && target.getAttribute("xo-source") == (new_node.getAttribute("xo-source") || target.getAttribute("xo-source"))
	//    || target.hasAttribute("xo-stylesheet") && target.getAttribute("xo-stylesheet") == (new_node.getAttribute("xo-source") || target.getAttribute("xo-stylesheet"))
	//)
	//) {
	//    target.staticAttributes = [...target.attributes || []].filter(attr => !["xo-source", "xo-stylesheet", "xo-swap"].includes(attr.name)).map(attr => `@${attr.name}`);
	//}
	let swap = document.firstElementChild.cloneNode().classList;
	swap.value = target.nodeType === Node.ELEMENT_NODE && (new_node.nodeType === Node.ELEMENT_NODE && new_node.getAttribute("xo-swap") || target.getAttribute("xo-swap")) || "";
	//let static = document.firstElementChild.cloneNode().classList;
	//static.value = target.nodeType === Node.ELEMENT_NODE && target.getAttribute("xo-static") || "";
	//let swap_rules = (new_node.nodeType === Node.ELEMENT_NODE && new_node.getAttribute("xo-swap") || '').split(/\s+/g);
	//(target.staticAttributes instanceof Array && (target.constructor != HTMLElement && target.constructor === new_node.constructor || target.nodeName.toUpperCase() == new_node.nodeName.toUpperCase())) && static.add(...(target.staticAttributes || []).filter(attr => !swap_rules.includes(attr)));
	if (
		instanceOf.call(target, HTMLElement)
		&& target.localName === "code"
		&& new_node.nodeType === Node.ELEMENT_NODE
		&& !(new_node.namespaceURI || "").startsWith("http://www.w3.org/")
	) {
		new_node = xover.dom.createXMLView(target, new_node);
	}
	//for (let item of [...static].filter(item => item != "@*" && item[0] == "@")) {
	//    let static_attribute = target.getAttributeNode(item.substring(1));
	//    if (!static_attribute) continue;
	//    if (static_attribute.name == "class") {
	//        let source_node = static_attribute.ownerElement;
	//        for (let class_name of static_attribute.ownerElement.classList) {
	//            if (class_name[0] == "-") {
	//                new_node.classList.remove(class_name.slice(1))
	//            }
	//            new_node.classList.add(class_name)
	//        }
	//    } else if (static_attribute.name == "style") {
	//        let source_node = static_attribute.ownerElement;
	//        for (let [property] of [...source_node.attributeStyleMap]) {
	//            new_node.style[property] = source_node.style[property];
	//            //new_node.attributeStyleMap.set(property, source_node.attributeStyleMap.get(property)) /*This method throws an error for some valid styles*/
	//        }
	//    } else {
	//        new_node.importAttributeNode(static_attribute, { silent: true })
	//    }
	//}
	//let named_slots = new_node.nodeType === Node.ELEMENT_NODE && new_node.hasAttribute("xo-source") && !(new_node.hasAttribute("xo-stylesheet")) && new_node.querySelectorAll("slot[name]") || [];
	//if (named_slots.length) {
	//    let context = new_node.source;
	//    if (context.documentElement && context.documentElement.matches("xson:*")) {
	//        for (let slot of named_slots) {
	//            let name = slot.name;
	//            let new_content = context.documentElement.get(name);
	//            if (!(name && new_content)) continue
	//            slot.replaceChildren(...[new_content.value].flat())
	//        }
	//    }
	//}
	////if (![HTMLScriptElement].includes(target.constructor) && target.isEqualNode(new_node)) return target;
	let target_source = target.nodeType === Node.ELEMENT_NODE && target.getAttribute("xo-source")
	let target_stylesheet = target.nodeType === Node.ELEMENT_NODE && target.getAttribute("xo-stylesheet")
	let new_source = new_node.nodeType === Node.ELEMENT_NODE && new_node.getAttribute("xo-source")
	let new_stylesheet = new_node.nodeType === Node.ELEMENT_NODE && new_node.getAttribute("xo-stylesheet")
	let target_origin_stamp = target.nodeType === Node.ELEMENT_NODE && xover.references.normalizeOriginSignature(target.getAttribute("xo-origin-stamp"));
	let new_origin_stamp = new_node.nodeType === Node.ELEMENT_NODE
		&& (xover.references.normalizeOriginSignature(new_node.getAttribute("xo-origin-stamp")) || xover.references.originSignature.call(new_node));
	let same_origin_target = target_origin_stamp && new_origin_stamp && target_origin_stamp === new_origin_stamp;
	let new_metaNodes = xover.xml.getMetaNodes.call(new_node);
	//if (instanceOf.call(target, CustomElement) && !instanceOf.call(new_node, HTMLTemplateElement)) debugger;
	let same_source = (new_node.getAttributeNode("xo-stylesheet") || new_node.getAttributeNode("xo-source") || target.getAttributeNode("xo-stylesheet") || target.getAttributeNode("xo-source") || {}).source === (target.getAttributeNode("xo-stylesheet") || target.getAttributeNode("xo-source") || new_node.getAttributeNode("xo-stylesheet") || new_node.getAttributeNode("xo-source") || {}).source || false;
	let same_scope = xover.mode === "modern"
		? target.nodeType === Node.ELEMENT_NODE && new_node.nodeType === Node.ELEMENT_NODE && xover.references.signature.call(target.scope) === xover.references.signature.call(new_node.scope) || false
		: (new_node.getAttributeNode("xo-store") || new_node.getAttributeNode("xo-scope") || new_node.getAttributeNode("xo-source") || target.getAttributeNode("xo-store") || target.getAttributeNode("xo-scope") || target.getAttributeNode("xo-source") || {}).source === (target.getAttributeNode("xo-store") || target.getAttributeNode("xo-scope") || target.getAttributeNode("xo-source") || new_node.getAttributeNode("xo-store") || new_node.getAttributeNode("xo-scope") || new_node.getAttributeNode("xo-source") || {}).source || false;

	if (instanceOf.call(new_node, HTMLTemplateElement)) {
		new_node.content.querySelectorAll("script").forEach(el => el.replaceWith(el.cloneNode(true, { inert: true })));
		let attributes = [...new_node.attributes].filter(attr => attr.name.slice(0, 10) == "shadowroot" || ["xmlns"].includes(attr.name));
		if (!instanceOf.call(target, HTMLTemplateElement) && instanceOf.call(new_node, HTMLTemplateElement)) {
			attributes = attributes.concat([...target.attributes])
		}
		target.applyAttributes([...new_node.attributes].filter(attr => (target.attributes[attr.name] || {}).value !== attr.value && !attributes.some(el => el.name == attr.name)));
		let shadow_mode = new_node.hasAttribute("shadowroot") || new_node.hasAttribute("shadowrootmode");
		if (shadow_mode && target.shadowMode && target.composing) {
			let replacement = target.cloneNode(true, { inert: true });
			replacement.initialChildNodes = target.initialChildNodes.cloneNode(true);
			target.replaceWith(replacement);
			//target.shadowRoot && target.shadowRoot.replaceChildren();
			//target.remove()
			target = replacement;
		}
		//target.initialChildNodes = new_node.initialChildNodes || target.initialChildNodes;
		if (shadow_mode) {
			try {
				let slot_change = function (event) {
					if (this.parentElement.options) {
						this.assignedElements().filter(node => instanceOf.call(node, HTMLOptionElement)).forEach(el => this.parentElement.appendChild(el.cloneNode(true)))
					}
				}
				new_node.content.querySelectorAll("slot").forEach(slot => slot.addEventListener('slotchange', slot_change));
				let shadowRoot = target.attachShadow({ mode: 'open', ...Object.fromEntries(attributes.map(attr => [(attr.name.replace(/^shadowroot/, '') || "mode").replace(/focus/g, (match) => match[0].toUpperCase() + match.slice(1)), attr.value])) });
				shadowRoot.replaceChildren(...new_node.content.childNodes)
			} catch (e) {
				console.error(e)
			}
		} else if (new_node instanceof HTMLTemplateElement) {
			target.replaceChildren(...new_metaNodes, ...new_node.content.childNodes)
		}
		return target
	} else if (same_origin_target) {
		target.applyAttributes(new_node);
		target.replaceChildren(...new_node.childNodes);
		return target;
	} else if (
		!target.isEquivalentNode(new_node)
		|| new_node.isEquivalentNode(target) && target.hasOwnProperty("scope") && new_node.hasOwnProperty("scope") && target.scope !== new_node.scope && target.getAttribute("xo-stylesheet") !== new_node.getAttribute("xo-stylesheet")
		|| instanceOf.call(target, HTMLSlotElement)
		|| xover.manager.render.has(new_node) // TODO: check on xover.dom.combine with an await
		|| target.nodeType === Node.ELEMENT_NODE && new_node.isEquivalentNode(target) && (
            /*`${new_node.getAttributeNode("xo-scope")}` !== `${target.getAttributeNode("xo-scope")
            || new_node.getAttributeNode("xo-scope")}` && `${target.closest(`[xo-stylesheet],[xo-source]`).getAttributeNode("xo-source")}` == `${new_node.closest(`[xo-stylesheet],[xo-source]`).getAttributeNode("xo-source")}`
            || */swap.contains("self")
			|| new_node.nodeName.toLowerCase() !== 'body' && !(target.stamp === new_node.stamp && (target.getAttribute("id") || new_node.getAttribute("id")) == (new_node.getAttribute("id") || target.getAttribute("id")))
			|| [...swap].some(predicate => target.matches(predicate))
		)
		|| target.constructor !== new_node.constructor && new_node.nodeName.toLowerCase() !== 'body' && (
			target.id && target.id === new_node.id
			|| target.nodeType === Node.ELEMENT_NODE && same_source && same_scope
		)
		|| target.constructor == new_node.constructor && (
			![Node.ELEMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(target.nodeType)
			|| instanceOf.call(target, HTMLScriptElement, HTMLSelectElement)
			|| target.nodeType === Node.ELEMENT_NODE && !(same_source && same_scope)
		)
		|| instanceOf.call(target, SVGElement) && !instanceOf.call(new_node, SVGElement)
	) {
		let restore_focus = target.contains(document.activeElement)
		//target.nodeType === Node.ELEMENT_NODE && new_node.applyAttributes([...target.attributes].filter(attr => !(attr.localName == "xo-source" && !["seed","active","inherit"].includes(attr.value))));
		////for (let item of [...static].filter(item => item != "@*" && item[0] == "@")) { // TODO: Review this logic
		////    new_node.setAttributeNode(target.removeAttributeNode(target.getAttributeNode(item.slice(1))))
		////}
		xover.xml.getMetaNodes.call(target).forEach(node => node.remove());
		//if (new_node instanceof HTMLDialogElement) {
		//	const content = new_node.firstElementChild;
		//	let dialog = xover.dom.createDialog(content)
		//	new_node = dialog;
		//}
		//if (new_node instanceof HTMLDialogElement) {
		//	const content = new_node.firstElementChild;

		//	const dialog = document.createElement("dialog");
		//	const form = document.createElement("form");
		//	form.method = "dialog";

		//	form.append(content);
		//	dialog.append(form);

		//	document.body.append(dialog);

		//	// Sin showModal()

		//	new_node = dialog;
		//}
		target.replaceWith(...new_metaNodes, new_node);
		restore_focus && typeof (new_node.focus) === "function" && new_node.focus();
		return new_node
	} else if (
		!instanceOf.call(target, ShadowRoot) && (!instanceOf.call(target, HTMLElement) && target.constructor === new_node.constructor || target.nodeName.toLowerCase() == new_node.nodeName.toLowerCase()) && target.id == new_node.id && (target_source || new_source) == (new_source || target_source)
		|| target.attributes && target.hasAttribute("xo-stylesheet") && target_stylesheet == new_stylesheet
		|| target.parentNode && target.parentNode.matches(".xo-swap")
	) {
		//let swap_attributes = (new_node.attributes && new_node.getAttribute("xo-swap") || '').split(" ");
		//let remove_attributes = [...target.attributes || []].filter(attr => swap_attributes.includes(`@${attr.name}`) && !static.contains(`@${attr.name}`) && ![...new_node.attributes].map(NodeName).concat(["id", "class", "xo-source", "xo-stylesheet", "xo-suspense", "xo-stop", "xo-site", "xo-schedule", "xo-static"]).includes(attr.name));
		//for (let attr of remove_attributes) {
		//    if (["checked"].includes(attr.name) && target[attr.name]) {
		//        target[attr.name] = false
		//    }
		//    attr.remove({ silent: true })
		//}
		let swap = []; // TODO: Check if this part is necessary
		//for (let attr of [...target.attributes].filter(attr => attr.name.indexOf("xo-swap-") == 0).filter(el => el[0] === '@')) {
		//    debugger
		//    if (["@class"].includes(attr)) {
		//        swap = (swap || []).concat(new_node.getAttribute(`xo-swap-${attr.substring(1)}`).split(/\s+/).map(value => `.${value}`));
		//    } else {
		//        swap = (swap || []).push(attr)
		//    }
		//}

		////let swap = [current.closest('*').getAttributeNode(`xo-swap-${change.name}`) || {}].filter(attr => attr.name).map(attr => (["xo-swap-class"].includes(attr.name)) ? attr.value.split(/\s+/g).map(value => `.${value}`) : `${attr.name.replace(/^xo-swap-/, '@')}`).flat();

		let source = new_node;
		for (let swap_attr of [...source.closest('*').attributes].filter(attr => attr.name.indexOf(`xo-swap-`) == 0)) {
			let attr = source.getAttributeNode(`${swap_attr.name.replace(/^xo-swap-/, '')}`) || {};
			swap.push(`@${attr.name}`)
			if (["class", "style"].includes(attr.name)) {
				swap = swap.concat(swap_attr.value.split(/\s+/g).filter(Boolean).map(item => `${attr.name == 'class' ? '.' : ''}${item}`))
				swap = swap_attr.value.split(/\s+/g).filter(Boolean).map(item => `${attr.name == 'class' ? '.' : ''}${item}`);
				/*swap = source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean).map(item => `.${attr.value.split(/\s+/g).filter(Boolean).map(item => `.${item}`).concat(source.getAttribute(attr.localName).split(/\s+/g).filter(Boolean)).join(' ')}`);*/
				//let new_value = attr.value.split(/\s+/).filter(item => !swap.split(/\s+/g).includes(item));
				//source.setAttribute(attr.name, new_value.join(' '));
				//source.removeAttribute(`xo-swap-${attr.name}`);
			}
		}

		let swap_attributes = target.attributes && `@xo-swap @xo-store @xo-scope @xo-source @xo-stylesheet @xo-stamp @id ${(target.getAttribute("xo-swap") || '')}`.split(/\s+/g).concat(swap).distinct().filter(Boolean);
		target.attributes && target.applyAttributes(source, {
			swap: swap_attributes
		})
		if (instanceOf.call(new_node, CustomElement)) {
			if (new_node.initialChildNodes) target.initialChildNodes = new_node.initialChildNodes.cloneNode(true);
		} else if (target.shadowMode && !["open", "closed"].includes(target.getAttribute("shadowrootmode"))) {
			const initialChildNodes = /*target.initialChildNodes || */target.shadowRoot.childNodes;
			const new_target = target.cloneNode(true);
			target.replaceWith(new_target)
			target = new_target;
			target.replaceContent(...initialChildNodes)
		} else if (target.shadowRoot && new_node.shadowRoot && ["open", "closed"].includes(target.getAttribute("shadowrootmode"))) {
			xover.dom.combine(target.shadowRoot, new_node.shadowRoot);
		}
		if (new_node.childNodes.length && !["open", "closed"].includes(target.getAttribute("shadowrootmode"))) {
			//let active_element = new_node.children.toArray().find(node => node.isEqualNode(document.activeElement))
			try {
				target.replaceChildren(...new_node.childNodes)
			} catch (e) {
				if (!(e instanceof DOMException && e.name == 'NotFoundError')) {
					return Promise.reject(e)
				}
			}
			//active_element && xover.delay(100).then(() => active_element.focus());
		}
		return target
	} else {
		//[...target.childNodes].filter(el => el.set_id == new_node.set_id).remove();
		if (new_node instanceof Comment && new_node.data == 'ack:empty' && target.classList instanceof DOMTokenList) {
			target.classList.add("no-source")
			return target
		} else if (new_node instanceof Document || new_node instanceof DocumentFragment) {
			if (instanceOf.call(target, ShadowRoot)) {
				const host = target.host;
				if (host.checkVisibility()) {
					const styles = host.adoptedStyleSheets;
					target.adoptedStyleSheets = [xover.utils.cloneStylesheet(styles)];
				}
			}
			target.replaceChildren(...new_node.childNodes);
			return target
		} else if (xover.references.isSection(target)) {
			target.replaceChildren(new_node)
			return target
		} else {
			target.append(new_node);
			return new_node
		}
	}
}

xover.utils = {};

xover.utils.cloneStylesheet = function (sharedStylesheet) {
	const clonedStylesheet = new CSSStyleSheet();
	sharedStylesheet && clonedStylesheet.replaceSync([...sharedStylesheet.cssRules].map(rule => rule.cssText).join(''));
	return clonedStylesheet;
}

xover.utils.getCurrentFileName = function () {
	const error = new Error();
	const stack = error.stack;
	// The stack trace is usually formatted as lines. Split and analyze the second line.
	const stackLine = stack.split("\n")[2];
	const match = stackLine.match(/(?:\()?(.*?):\d+:\d+\)?$/);
	return match ? match[1] : null;
}

xover.dom.applyScripts = async function (scripts = []) {
	let target = this;
	let targetDocument = target.targetDocument || target.ownerDocument || instanceOf.call(target, Document) && this || window.document;
	for (let script of scripts) {
		try {
			let promise;
			if (script.hasAttribute("defer")) {
				await xover.manager.render.get(target);
			}
			let attribute = script.getAttributeNode("src") || script.getAttributeNode("href");
			if (attribute && script.selectSingleNode(`self::*[self::html:script[@src] or self::html:link[@href] or self::html:meta]`)) {
				if (attribute && ![...targetDocument.querySelectorAll(script.localName + `[${attribute.name}]`)].filter(node => node.isEqualNode(script.cloneNode()) || xover.URL(node.getAttribute(attribute.name)).href == xover.URL(script.getAttribute(attribute.name)).href || false).length) {
					let new_element = targetDocument.createElement(script.localName); /*script.cloneNode(); won't work properly*/
					[...script.attributes].map(attr => new_element.setAttributeNode(attr.cloneNode(true)));
					let on_load = script.textContent;
					new_element.setAttribute(attribute.name, attribute.value.replace(/^\//, location.basepath));
					if (instanceOf.call(new_element, HTMLScriptElement)) {
						promise = new Promise(async (resolve, reject) => {
							new_element.onload = function () {
								on_load && (function () { return eval.apply(this, arguments) }(on_load))
								resolve()
							};
							new_element.onerror = function (e) {
								reject(new LoadError(`Error loading script ${new_element.src}`, {src: new_element.src}))
							};
						});
					}
					(targetDocument.head || targetDocument.documentElement || targetDocument).appendChild(new_element);
				}
			} else if (!attribute && script.textContent) {
				script.textContent = xover.string.htmlDecode(script.textContent);
				if (script.selectSingleNode(`self::html:style`)) {
					const target = instanceOf.call(this, DocumentFragment) && this || instanceOf.call(this, Document) && targetDocument.querySelector("head,body") || targetDocument.firstElementChild || targetDocument;
					if (![...target.querySelectorAll(script.localName)].find(node => node.isEqualNode(script))) {
						target.appendChild(script);
						//let new_element = target.createElement(script.localName); /*script.cloneNode(); won't work properly*/
						//[...script.attributes].map(attr => new_element.setAttributeNode(attr.cloneNode(true)));
						//new_element.innerHTML = script.textContent;
						//target.appendChild(new_element);
					}
				} else {
					//let result = evalInScope(script.textContent, script.getAttributeNode("xo-scope") && script.scope || window)
					promise = new Promise(async (resolve, reject) => {
						if (script.hasAttribute("defer") || script.hasAttribute("async")) await xover.delay(1);
						xover.context = /*script.original || */script;
						let section = (xover.context || {}).section;
						let xo_stylesheet = (instanceOf.call(section, HTMLElement) && section || document.createElement("p")).getAttribute("xo-stylesheet");
						let result = (function () {
							if (window.document.contains(target)) {/*xover.context.parentNode*/
								try {
									return eval.apply(this, arguments)
								} catch (e) {
									return Promise.reject(e)
								}
							}
						}(`/*${xo_stylesheet}*/ let self = xover.context; let context = self.parentNode; let $context = self.parentNode; let constructor = context.constructor; ${script.textContent}; xover.context = undefined;`));
						if (['string', 'number', 'boolean', 'date'].includes(typeof (result))) {
							let target = document.getElementById(script.id);
							target && target.parentNode.replaceChild(target.ownerDocument.createTextNode(result), target);
						}
						resolve()
					})
				}
			} else {
				console.warn(`Empty tag`);
			}
			if (script.hasAttribute("defer") || ["high"].includes(script.getAttribute("fetchpriority"))) await promise;
		} catch (message) {
			return Promise.reject(message)
		}
	}
	return Promise.resolve(scripts)
}

xover.dom.combine = async function (target, new_node, isCurrent = () => true) { //TODO: revisar flujo de trasplantes
	xover.dom.combineGenerations = xover.dom.combineGenerations || new WeakMap();
	const combine_target = target;
	const combine_generation = (xover.dom.combineGenerations.get(combine_target) || 0) + 1;
	xover.dom.combineGenerations.set(combine_target, combine_generation);
	// A parent combine can move a managed descendant, but it must not invalidate
	// that descendant's independent render. Only a newer combine for this exact
	// target supersedes the current operation.
	const isCurrentCombine = () => isCurrent() && xover.dom.combineGenerations.get(combine_target) === combine_generation;
	let document = target.ownerDocument || window.document;
	let source_element = new_node && (
		new_node.documentElement
		|| new_node.firstElementChild
		|| new_node.nodeType === Node.ELEMENT_NODE && new_node
	);
	if (
		instanceOf.call(target, HTMLElement)
		&& target.localName === "code"
		&& source_element
		&& !(source_element.namespaceURI || "").startsWith("http://www.w3.org/")
	) {
		new_node = xover.dom.createXMLView(target, new_node);
	}
	// XSLT output can leave character references as literal text inside raw-text
	// elements. Normalize every nested style/script here; applyScripts only sees
	// resources placed beside the transformation root.
	new_node.selectNodes(`descendant-or-self::*[self::html:style or self::html:script[not(@src)]][text()]`).forEach(node => {
		node.textContent = xover.string.htmlDecode(node.textContent);
	});
	let scripts;
	let script_wrapper = target.ownerDocument.createDocumentFragment();
	let post_render_scripts = target.ownerDocument.createDocumentFragment();
	!instanceOf.call(new_node.firstElementChild, HTMLHtmlElement) && script_wrapper.append(...new_node.selectNodes(`html:style|descendant-or-self::*[self::html:script[@src or @async or not(text())][not(@defer)] or self::html:link[@href] or self::html:meta][not(text())]`));
	if (new_node instanceof DocumentFragment) {
		let documentElement = new_node.queryChildren(":only-child") || new_node.queryChildren(`:not(link,script,style)`) || new_node.firstElementChild || new_node.lastChild;
		let previousNode = documentElement.previousElementSibling;
		while (previousNode) {
			let previousSibling = previousNode.previousElementSibling;
			if (instanceOf.call(previousNode, HTMLScriptElement) || instanceOf.call(previousNode, HTMLLinkElement) || instanceOf.call(previousNode, HTMLMetaElement)) {
				previousNode.replaceWith(previousNode.ownerDocument.createComment(`${previousNode.localName} removed (preRender)`));
				script_wrapper.prepend(previousNode);
			}
			previousNode = previousSibling;
		}
		let nextNode = documentElement.nextElementSibling;
		while (nextNode) {
			let nextSibling = nextNode.nextElementSibling;
			if (instanceOf.call(nextNode, HTMLScriptElement) || instanceOf.call(nextNode, HTMLLinkElement) || instanceOf.call(nextNode, HTMLMetaElement)) {
				nextNode.replaceWith(nextNode.ownerDocument.createComment(`${nextNode.localName} removed (postRender)`));
				post_render_scripts.append(nextNode);
			}
			nextNode = nextSibling;
		}
	}
	if (instanceOf.call(target, HTMLElement) && (new_node instanceof Document || new_node instanceof DocumentFragment)) {
		////if (target.localName != 'code' && !(new_node.firstElementChild instanceof HTMLElement)) {
		////    let named_slots = target.querySelectorAll("slot[name]");
		////    if (named_slots.length) {
		////        for (let slot of named_slots) {
		////            let name = slot.name;
		////            let new_content = new_node.documentElement.get(name);
		////            if (!(name && new_content)) continue
		////            slot.replaceChildren(...[new_content.value].flat())
		////        }
		////        return target;
		////    }
		////}
		//let named_slots = target.localName != 'code' && (new_node.content || new_node).querySelectorAll("slot[name]") || [];
		//for (let slot of named_slots) {
		//    if (target.hasAttribute(slot.getAttribute("name"))) {
		//        slot.replaceChildren(target.getAttribute(slot.getAttribute("name")))
		//    } else {
		//        slot.replaceChildren(...slot.childNodes)
		//    }
		//}
		if ((new_node.firstElementChild || new_node).namespaceURI == xover.spaces["xson"]) {
			new_node = xover.xml.toJSON(new_node)
			new_node = JSON.stringify(new_node)
		}
		if (!instanceOf.call(new_node, Node)) {
			new_node = new Text(new_node)
		} else if (target.nodeName !== 'SLOT' && new_node.childElementCount > 1) {
			let target_clone = target.cloneNode();
			target_clone.append(...new_node.childNodes)
			new_node = target_clone;
		} else if (new_node.childElementCount <= 1) {
			new_node = new_node.firstElementChild || new_node.firstChild
		}
	}
	if (!instanceOf.call(new_node, Node)) return Promise.reject(new Error(`Couldn't combine with ${new_node}`));
	if (new_node.namespaceURI == xover.spaces["xsl"] && new_node.attributes.xmlns == xover.spaces["xhtml"]) {
		new_node = xover.xml.createDocument("<empty/>").transform(new_node.ownerDocument);
		return xover.dom.combine(target, new_node);
	}

	//if (!(target.getAttribute("xo-source") == new_node.getAttribute("xo-source") && target.getAttribute("xo-stylesheet") == new_node.getAttribute("xo-stylesheet"))) {
	if (instanceOf.call(new_node, HTMLTemplateElement) || !xover.references.scopeChanged(target, new_node)) {
		target = [...target.querySelectorAll(":scope > [xo-source],:scope > [xo-stylesheet]")].filter(el => !instanceOf.call(el, HTMLStyleElement, HTMLScriptElement)).find(el => el.getAttributeNodeOrMock("xo-source").source == (new_node.getAttributeNode("xo-source") || {}).source && el.getAttribute("xo-stylesheet") == new_node.getAttributeNode("xo-stylesheet")) || target;
	}
	//}
	//if (new_node.getAttribute("xo-source") != target.getAttribute("xo-source") && target.getAttributeNodeOrMock("xo-source").source == new_node.getAttributeNodeOrMock("xo-source").source) { //removed to avoid xo-source="null" from being set
	//    new_node.setAttributeNode(target.getAttributeNodeOrMock("xo-source").cloneNode(true))
	//}

	script_wrapper.hasChildNodes() && await xover.dom.applyScripts.call(target, [...script_wrapper.children]);

	//if (new_node.content) {
	//    await xover.dom.applyScripts.call(target, new_node.content.selectNodes("script"));
	//}

	let before_dom = new xover.listener.Event('beforeRender', { store: target.store, stylesheet: target.stylesheet, target, document, context: target.contextNode, dom: new_node.cloneNode(true), element: new_node }, new_node);
	window.dispatchEvent(before_dom);
	if (before_dom.defaultPrevented) return target;
	target.disconnected = false;
	for (let node of new_node.selectNodes('.//*[self::html:script][@src]')) {
		post_render_scripts.append(...xover.xml.getMetaNodes.call(node), node);
	}

	await xover.signal.update.call(new_node, async function (key) {
		let scope = (new_node.hasAttribute(key)) ? new_node : await this.scope;
		return scope.single('./' + key) || scope.single('./@' + key) || key
	});
	for (const input of [...target.querySelectorAll("input[type=text][value]")].filter(input => input !== document.activeElement && input.value != input.getAttribute("value"))) { //This code syncs the value (usually visible) with its attribute
		input.setAttribute("value", input.value)
	}

	if (new_node && (new_node.localName || '') == "html") {
		//return Promise.reject(`HTML no soportado`)
		//dom.namespaceURI == "http://www.w3.org/1999/xhtml"
		//xover.dom.setEncryption(new_node, 'UTF-7');
		new_node.selectNodes('//text()[.="�"]').remove();
		let iframe;
		if ((document.activeElement || {}).localName == 'iframe') {
			iframe = document.activeElement;
			target = iframe.contentDocument && iframe.contentDocument.querySelector('main,table,div,span');
			let iframe_change = target && new_node.querySelector(target.localName);
			if (!(target && target.parentElement && iframe_change)) return iframe;
			target.parentElement.replaceChild(iframe_change, target);
		} else {
			//target.replaceChildren();
			if (target.localName == "iframe") {
				iframe = target;
			} else {
				let tag = (new_node.store || {}).tag;
				iframe = top.document.createElement('iframe');
				new_node.selectNodes(`.//@src|.//@href`).forEach(attr => attr.value = xover.URL(attr.value, attr.ownerDocument.url).toString());
				iframe.style.width = "100vw"
				iframe.style.height = "100vh"
				iframe.setAttributeNS(null, "xo-source", tag);
				//stylesheet_href && iframe.setAttributeNS(null, "xo-stylesheet", stylesheet_href);
				//iframe.style.backgroundColor = 'white';
				//xover.xml.combine(target, iframe);
				Object.entries(xover.listener).filter(([, handler]) => typeof (handler) == 'function').forEach(([event_name, handler]) => iframe.addEventListener(event_name, handler));
				//iframe.addEventListener('focusout', xover.listeners.dom.onfocusout);
				//iframe.addEventListener('change', xover.listeners.dom.onchange);
			}
			let html_content = new_node.stringify()
			iframe.src = 'about:blank';
			iframe.addEventListener('load', () => {
				const idoc = iframe.contentDocument;
				idoc.open();
				idoc.write(xover.string.htmlDecode(html_content));
				idoc.close();
				iframe.removeAttribute('src');
				let iframe_source = iframe.source;
				let sibling_iframes = iframe_source == null ? [] : [...(iframe.parentElement || {}).children || []].filter(el => el.localName == 'iframe' && el.source === iframe_source);
				let installed_iframe = sibling_iframes.pop();
				sibling_iframes.filter(el => el !== installed_iframe).forEach(el => el.remove());
			});
		}
		new_node = iframe;
	}
	if (!isCurrentCombine()) return target;
	xover.xml.staticMerge(target, new_node);

	new_node.selectNodes(`.//@src|.//@href`).filter(attr => attr.value.search(/\.\./) != -1).forEach(attr => {
		attr.value = xover.URL(attr).href
	});

	let changes = xover.xml.getDifferences.call(target, target, new_node, true);
	let sectionPlan = xover.xml.sectionPlans.get(new_node);
	// Placeholders only exist while the two detached/live trees are aligned.
	// They must never leak into the rendered DOM or participate in a later run.
	const discardSyntheticPlaceholders = root => root && root.querySelectorAll
		&& [...root.querySelectorAll("slot.placeholder")]
			.filter(xover.xml.isSyntheticPlaceholder)
			.forEach(placeholder => placeholder.remove());
	if (!changes.length) {
		discardSyntheticPlaceholders(target);
		discardSyntheticPlaceholders(new_node);
		return target;
	}
	//let preceding_siblings = [];
	//let target_preceding_siblings = [];

	//target.ownerDocument.disconnect();

	//scripts = !instanceOf.call(new_node, HTMLTemplateElement, CustomElement) && new_node.selectNodes('descendant-or-self::html:script[not(@src)][text()]').map(el => {
	//    let cloned = el.cloneNode(true);
	//    cloned.original = el;
	//    el.textContent = ''
	//    Object.defineProperty(cloned, 'parentNode', {
	//        value: el.parentNode
	//    });
	//    return cloned;
	//}) || [];
	scripts = !instanceOf.call(new_node, HTMLTemplateElement, CustomElement) && new_node.selectNodes('descendant-or-self::html:script[not(@src)][text()]').map(el => {//makes script inert
		let cloned = el.cloneNode(true, true);
		cloned.original = el;
		//el.textContent = ''
		Object.defineProperty(cloned, 'parentNode', {
			value: el.parentNode
		});
		el.replaceWith(cloned);
		return cloned
	}) || [];
	if (before_dom.cancelBubble || before_dom.defaultPrevented) return target;
	let syncLiveSection = function (live, candidate) {
		for (let prop of ["scope", "store", "source"]) {
			if (Object.prototype.hasOwnProperty.call(candidate, prop)) live[prop] = candidate[prop];
		}
	}
	//let coordinates = active_element.scrollPosition;

	////target.observer && target.observer.disconnect();
	let pendingTransplants = sectionPlan && sectionPlan.transplants || [];
	let findCurrentSection = function (pair) {
		if (!(pair.origin && combine_target && combine_target.querySelectorAll)) return null;
		return [combine_target, ...combine_target.querySelectorAll('[xo-origin-stamp]')].find(section =>
			section.isConnected
			&& xover.references.normalizeOriginSignature(section.getAttribute("xo-origin-stamp")) === pair.origin
		) || null;
	}
	let transplantSections = function (change, current) {
		if (!(change && change.contains)) return;
		for (let pair of pendingTransplants.filter(pair => !pair.applied && change.contains(pair.current))) {
			if (!isCurrentCombine()) return;
			let live = pair.change;
			if (pair.wasConnected && !live.isConnected) live = findCurrentSection(pair);
			if (!live) {
				pair.stale = true;
				continue;
			}
			if (pair.current === change && live === current) {
				// The difference already compares the reserved candidate with its
				// live counterpart. Keep the live node connected and consume only
				// the detached candidate. Enclosing changes are processed first, so
				// relocation has already happened when the parent required it.
				syncLiveSection(live, pair.current);
				pair.current.remove();
				pair.change = live;
				pair.applied = true;
				continue;
			}
			// Moving the live node is safe even when its own render is in flight:
			// that render keeps operating on the same node at its new location.
			syncLiveSection(live, pair.current);
			pair.current.replaceWith(live);
			pair.change = live;
			pair.applied = true;
		}
	}
	for (let changeSet of changes.sort((a, b) => {
		let [[aNode]] = a;
		let [[bNode]] = b;
		if (!a.transplant && aNode.contains && aNode.contains(bNode)) return -1;
		if (!b.transplant && bNode.contains && bNode.contains(aNode)) return 1;
		const aIsXO = aNode.nodeName.startsWith("XO-");
		const bIsXO = bNode.nodeName.startsWith("XO-");
		if (aIsXO && !bIsXO) return 1;
		if (!aIsXO && bIsXO) return -1;
		return aNode.nodeName.localeCompare(bNode.nodeName);
	})) {
		if (!isCurrentCombine()) return target;
		let [[current, change]] = changeSet;
		if (current.nodeType === Node.ELEMENT_NODE && current.localName === "slot" && current.classList.contains("placeholder")
			&& pendingTransplants.some(pair => pair.applied && pair.current === change)) continue;
		////if ((current instanceof HTMLElement || current instanceof SVGElement) && current !== target && current.hasAttribute("xo-stylesheet")) {
		////    continue;
		////}
		//if (!current.parentNode) continue;
		////if (!current.ownerDocument.contains(current)) continue;
		let target_preceding_siblings = [];
		let change_preceding_siblings = [];
		if (target === current) {
			target_preceding_siblings = (current.selectNodes("preceding-sibling::comment()") || []).filter(el => el.relatedNode = target);
			change_preceding_siblings = change.selectNodes("preceding-sibling::comment()");
		}
		let result = current;
		transplantSections(change, current);
		if (pendingTransplants.some(pair => pair.applied && pair.current === change && pair.change === current)) continue;
		[...change.querySelectorAll(`slot.placeholder`)].remove();
		let active_element = document.activeElement;
		let selector, selection, current_value;
		if (current.contains(document.activeElement)) {
			current_value = active_element instanceof HTMLInputElement && active_element.value || undefined;
			selector = active_element.selector;
			selection = xover.dom.getCaretPosition(active_element)
		}
		if (change.nodeType === Node.ATTRIBUTE_NODE || current.nodeType === Node.ATTRIBUTE_NODE && change.nodeType === Node.ELEMENT_NODE && !change.hasAttribute(current.name)) {
			const owner = xover.xml.combine(current, change);
			if (change.nodeType !== Node.ATTRIBUTE_NODE) result = owner;
			if (changeSet.declaration) xover.xml.combine(changeSet.declaration, change);
		} else if (document.startViewTransition && document.visibilityState === "visible" && current.isConnected && (current.nodeType === Node.ELEMENT_NODE && current.querySelector("[style*=view-transition-name]") || change.nodeType === Node.ELEMENT_NODE && change.querySelector("[style*=view-transition-name]"))) {
			(current.closest(`:not(slot)`) || current).querySelectorAll("[style*=view-transition-name][id]").toArray().map(item => [item, change.querySelector(`[id=${item.id}]`)]).filter(([, matched]) => matched).forEach(([curr, matched]) => matched.style.viewTransitionName = curr.style.viewTransitionName);
			change.querySelectorAll("[style*=view-transition-name][id]").toArray().map(item => [item, current.closest(`:not(slot)`).querySelector(`[id=${item.id}]`)]).filter(([, matched]) => matched).forEach(([curr, matched]) => matched.style.viewTransitionName = curr.style.viewTransitionName);
			try {
				let view_transition = document.startViewTransition(() => result = xover.xml.combine(current, change)) || {};
				view_transition.ready?.catch(() => { });
				view_transition.updateCallbackDone?.catch(() => { });
				await view_transition.finished;//.then(() => img.style.viewTransitionName = '');
			} catch (e) {
				result = xover.xml.combine(current, change)
				if (!(e && ['AbortError', 'InvalidStateError', 'TimeoutError'].includes(e.name))) {
					throw (e)
				}
			}
		} else if (current.nodeType === change.nodeType && current.nodeName !== change.nodeName && current.nodeName === 'SLOT' && current.classList.contains("placeholder")) {
			current.replaceWith(change)
		} else if (current.nodeType === change.nodeType && current.nodeName !== change.nodeName && change.nodeName === 'SLOT' && change.classList.contains("placeholder")) {
			if (xover.references.isSection(current) || current.hasAttribute("xo-origin-stamp")) {
				// A placeholder in the new transform must not discard content managed by
				// its own store/source. Keep the live section and consume the placeholder.
				change.remove();
			} else if (target.contains(current)) { //target.contains((current.closest("[xo-stamp]") || current).parentNode)
				current.remove({ silent: true }) //TODO: Check what are the rules to remove
			} else {
				change.remove()
			}
		} else {
			result = xover.xml.combine(current, change);
		}
		for (let option of result.querySelectorAllInclusive("input[checked]:not(:checked)")) { //fixes unmatching prop and attr
			option.checked = !!option.getAttributeNode("checked")
		}
		if (selector && active_element !== document.activeElement) {
			active_element = (document.querySelector(selector) || document.createElement("p"));
			if (current_value) {
				active_element.value = current_value;
			}
			let focus_attr = active_element.getAttributeNode("onfocus");
			focus_attr && focus_attr.remove()
			if (selection) {
				xover.dom.setCaretPosition(active_element, selection);
			} else {
				active_element.focus();
			}
			setTimeout(() => {
				active_element.addEventListener('focus', function (event) {
					event.stopImmediatePropagation();
				}, { once: true });

				active_element.addEventListener('focusin', function (event) {
					event.stopImmediatePropagation();
				}, { once: true });
			}, 0);
			focus_attr && active_element.setAttributeNode(focus_attr)
		}
		//!(active_element.cloneNode().isEqualNode(document.activeElement.cloneNode())) && change.focus();

		if (change_preceding_siblings.length) {
			change_preceding_siblings.forEach(node => node.relatedNode = result);
			result.before(...change_preceding_siblings)
		}
		if (target === current) {
			target = result;
		}
	}
	// Synthetic slots are references used by the change and transplant plans.
	// Removing them before the loop makes A-only live sections disappear and
	// prevents B-only nodes from being inserted. At this point every applicable
	// placeholder has either been consumed or can safely be discarded.
	discardSyntheticPlaceholders(target);
	discardSyntheticPlaceholders(new_node);
	//if (coordinates) coordinates.target.scrollPosition = { behavior: 'instant', top: coordinates.y, left: coordinates.x };
	await xover.init.behaviors.call(target);
	post_render_scripts.childNodes.length && xover.delay(1).then(() => xover.dom.applyScripts.call(target, post_render_scripts.childNodes));
	//if (other_scripts.length) {
	//    xover.dom.applyScripts.call(document, other_scripts);
	//}

	//if (window.MathJax) {/*TODO: Mover este código a algún script diferido*/
	//    MathJax.typeset && MathJax.typeset();
	//} else if (target.selectSingleNode('//mml:math') || ((target || {}).textContent || '').match(/(?:\$\$|\\\(|\\\[|\\begin\{.*?})/)) { //soporte para MathML
	//    if (!window.MathJax) {
	//        window.MathJax = {
	//            loader: { load: ['[mml]/mml3'] }
	//        }
	//    }
	//    let script = document.createElement('script');
	//    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
	//    document.head.appendChild(script);
	//}

	let unbound_elements = target.querySelectorAll('[xo-source=""],[xo-store=""],[xo-scope=""]');
	if (unbound_elements.length) {
		console.warn(`There ${unbound_elements.length > 1 ? 'are' : 'is'} ${unbound_elements.length} disconnected element${unbound_elements.length > 1 ? 's' : ''}`, unbound_elements)
	}
	//let invalid_scope = target.querySelectorAll('[xo-source][xo-scope],[xo-stylesheet][xo-scope]');
	//if (invalid_scope.length) {
	//    console.warn(`There ${invalid_scope.length > 1 ? 'are' : 'is'} ${invalid_scope.length} misconfigured element${invalid_scope.length > 1 ? 's' : ''}`, invalid_scope)
	//}

	xover.dom.applyScripts.call(target, scripts);
	xover.initializeElementListeners(target);
	return target;

	///*TODO: Mover este código a algún script diferido*/
	//target.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(function (tooltipTriggerEl) {
	//    return new bootstrap.Tooltip(tooltipTriggerEl)
	//})
}

xover.listener.on(['append::iframe[xo-source],iframe[xo-stylesheet]', 'init::iframe[xo-source],iframe[xo-stylesheet]'], function () {
	let iframe = this;
	iframe.addEventListener('load', async function () {
		function loadScript(type, ...files) {
			files = files.filter(Boolean);
			if (!files.length) return;
			let window = this.ownerDocument.defaultView;
			let target = instanceOf.call(this, Node) && this || iframe.contentDocument || iframe.contentWindow.document;
			target = target.body || target;
			let nodes = [];
			for (let file of files) {
				if (typeof (file) === 'function') {
					file.call(window);
					continue;
				}
				const node = window.document.createElement(type == 'style' ? 'link' : type);
				if (instanceOf.call(node, HTMLScriptElement)) {
					node.type = 'text/javascript';
					node.src = new xover.URL(file);
				} else {
					node.rel = 'stylesheet';
					node.type = 'text/css';
					node.media = 'all';
					node.href = new xover.URL(file);
				}
				nodes.push(node);
				target.appendChild(node);
			}
			return nodes.length > 1 ? nodes : nodes[0];
		}
		function loadScriptsSequentially(type, script, ...scripts) {
			let target = this;
			let node = loadScript.call(target, type, script);
			if (!scripts.length) return;
			node.onload = function () {
				loadScriptsSequentially.call(target, type, ...scripts);
			}
		}

		try {
			await xover.modernize.call(iframe.contentWindow);
			iframeDocument = iframe.contentDocument || iframe.contentWindow.document;
			iframeDocument.parentFrame = iframe;
			//const script = iframeDocument.createElement('script');
			//script.id = 'xover';
			//script.type = 'text/javascript';
			//script.text = `var xover = (xover || parent.xover); document.xover_global_refresh_disabled=true; xover.modernize(document.defaultView); [...document.querySelectorAll("script#xover")].forEach(el => el.remove())`;
			//iframeDocument.body.prepend(script);
			let custom_styles = xover.manifest.getSettings(iframe, "styles")
			loadScript.call(iframeDocument.head, "style", ...custom_styles);

			let custom_scripts = xover.manifest.getSettings(iframe, "scripts")
			loadScriptsSequentially.call(iframeDocument.body, "script", ...custom_scripts);
			xover.dom.Observer(iframeDocument);
			xover.signal.update.call(iframeDocument);
		} catch (e) {
			console.error(e)
		}
	})

	try {
		const contentWindow = iframe.contentWindow;
		contentWindow.xover = (xover || parent.xover);
		xover.modernize.call(contentWindow).catch(error => console.error('XOver iframe modernization failed', error));
		contentWindow.addEventListener('message', function (event) {
			if (event.origin === location.origin && event.data.type === 'applyStyles') {
				const document = this.document;
				if (document.head) {
					const style = document.createElement("style");
					style.textContent = event.data.styles;
					document.head.appendChild(style);
				} else {
					document.addEventListener("DOMContentLoaded", () => {
						const style = document.createElement("style");
						style.textContent = event.data.styles;
						document.head.appendChild(style);
					});
				}
			}
		});
	} catch (e) {
		if (e.name == 'SecurityError') {
			return
		} else {
			console.error(e)
		}
	}

	Object.entries(xover.listener).filter(([, handler]) => typeof (handler) == 'function').forEach(([event_name, handler]) => iframe.addEventListener(event_name, handler));
}, { priority: 998 })

xover.xml.createElement = function (tagName) {
	let { prefix } = xover.xml.getAttributeParts(tagName);
	let target_document = xover.stores.active.document;
	let namespace = (target_document.documentElement || target_document).resolveNS(prefix) || xover.spaces[prefix];
	return document.implementation.createDocument(namespace || "", tagName, null).documentElement;
}

xover.xml.clone = function (source) {
	return xover.xml.createDocument(source);
}

xover.xml.fromHTML = function (element) {
	let xhtml = document.implementation.createDocument("http://www.w3.org/1999/xhtml", "", null);
	if (element) {
		xhtml.appendChild(xhtml.importNode(element.documentElement || element, true));
	}
	return xhtml
}

xover.data.createMessage = function (message_content, message_type) {
	let message = xover.xml.createDocument('<xo:message xmlns:xo="http://panax.io/xover" type="' + (message_type || "exception") + '"/>')/*.seed()*/; // seed method is not called automatically
	if (message_content instanceof HTMLElement) {
		message.documentElement.append(message_content)
	} else if (instanceOf.call(message_content, Document, DocumentFragment)) {
		message.documentElement.append(...message_content.childNodes)
	} else if ({}.constructor === message_content.constructor) {
		message = xover.xml.fromJSON(message_content, { mode: 'elements' });
	} else {
		message.documentElement.set(message_content.toString());
	}
	console.trace();
	return message;
}

xover.sources.defaults["styles.css"] = xover.xml.createDocument(`
<style>
iframe {
    display: block;       
    background: #000;
    border: none;         
    height: 100vh;        
    width: 100vw;
    resize: both;
}

dialog {
  max-width: 50ch;
}
dialog > * {
  margin: 0 0 0.5rem 0;
}

dialog::-webkit-backdrop {
  background: rgba(0, 0, 0, 0.4);
}

dialog::backdrop {
  background: rgba(0, 0, 0, 0.4);
}

form {
  display: grid;
  gap: 1em;
}

footer {
    position: fixed !important;
    bottom: 0px;
    display: block;
    margin-bottom: 15px;
}

header {
    position: fixed !important;
    top: 0px;
    display: block;
    margin-top: 15px;
}
</style>`);

xover.sources.defaults["error.xslt"] = xover.xml.createDocument(`
<xsl:stylesheet version="1.0"                                                                           
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"                                                    
    xmlns="http://www.w3.org/1999/xhtml">                                                               
    <xsl:output method="xml" indent="no" />                                                             
    <xsl:template match="node()">
    <div class="jumbotron">                                                                             
        <div class= "container text-center" style="padding-top:30pt; padding-bottom:30pt;">             
            <h2 class="text-center">Parece que la versión que usas ha cambiado o contiene errores en este módulo. Por favor actualiza tus librerías o repórtalo con el administrador.</h2>    
            <br/><button type="button" class="btn btn-primary btn-lg text-center" onclick="xover.stores.active.sources.reload()">Actualizar librerías</button>                               
            <br/><br/><button type="button" class="btn btn-primary btn-lg text-center" onclick="xover.session.save()">Reportar</button>                                    
        </div>                                                                                          
    </div>                                                                                              
    </xsl:template>                                                                                     
    <xsl:template match="text()|processing-instruction()|comment()"/>
</xsl:stylesheet>`);

xover.sources.defaults["root.xml"] = xover.xml.createDocument(`<root/>`);

xover.sources.defaults["empty.xslt"] = xover.xml.createDocument(`
<xsl:stylesheet version="1.0"                                                                           
    xmlns:xo="http://panax.io/xover"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"                                                    
    xmlns:js="http://panax.io/languages/javascript"                                                    
    xmlns="http://www.w3.org/1999/xhtml">                                                               
    <xsl:output method="xml" indent="no" />
    <xsl:param name="js:snapshots"><![CDATA[self.store && self.store.snapshots.length || 0]]></xsl:param>
    <xsl:template match="xo:empty">
    <div class="jumbotron">                                                                             
        <div class= "container text-center" style="padding-top:30pt; padding-bottom:30pt;">             
            <h2 class="text-center">El documento está vacío.</h2>    
            <xsl:if test="$js:snapshots&gt;0">
            <br/><button type="button" class="btn btn-primary btn-lg text-center" onclick="this.store.undo()">Deshacer último cambio</button>
            <br/><br/><button type="button" class="btn btn-primary btn-lg text-center" onclick="this.store.document.fetch()">Descargar desde la fuente</button>
            </xsl:if>
        </div>                                                                                          
    </div>                                                                                              
    </xsl:template>                                                                                     
    <xsl:template match="text()|processing-instruction()|comment()"/>
</xsl:stylesheet>`);

xover.sources.defaults["shell.xslt"] = xover.xml.createDocument(`
<xsl:stylesheet version="1.0"                                                                           
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"                                                    
    xmlns="http://www.w3.org/1999/xhtml">                                                               
    <xsl:output method="xml" indent="no" />                                                             
    <xsl:template match="node()">
    <dialog open="open" style="width: fit-content; max-width: 600px; margin: auto; padding: 1rem; overflow: auto; position: fixed; z-index: var(--zindex-modal, 1055); min-width: fit-content; max-width: 90%;" role="alertdialog"><header style="display:flex;justify-content: end;"><button type="button" formmethod="dialog" aria-label="Close" onclick="this.closest('dialog').remove();" style="background-color:transparent;border: none;"><svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" class="bi bi-x-circle text-primary_messages" viewBox="0 0 24 24"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"></path><path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"></path></svg></button></header><form method="dialog" onsubmit="closest('dialog').remove()"><div class="p-5 mb-4 bg-light rounded-3">
      <div class="container-fluid py-5">
        <h1 class="display-5 fw-bold">Welcome to xover!</h1>
        <p class="col-md-8 fs-4">Please create your templates in your own transformation file.</p><p>Starting with shell.xslt is a good idea.</p>
        <a href="https://xover.dev" target="_blank">Show me how!</a>
      </div>
    </div></form></dialog>
    </xsl:template>                                                                                     
    <xsl:template match="text()|processing-instruction()|comment()"/>
</xsl:stylesheet> `);

xover.sources.defaults["login.xslt"] = xover.xml.createDocument(`
<xsl:stylesheet version="1.0"                                                                           
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"                                                    
    xmlns="http://www.w3.org/1999/xhtml">                                                               
    <xsl:output method="xml" indent="no" />                                                             
    <xsl:template match="node()">
    <dialog open="open" style="width: fit-content; max-width: 600px; margin: auto; padding: 1rem; overflow: auto; position: fixed; z-index: var(--zindex-modal, 1055); min-width: fit-content; max-width: 90%;" role="alertdialog"><header style="display:flex;justify-content: end;"><button type="button" formmethod="dialog" aria-label="Close" onclick="this.closest('dialog').remove();" style="background-color:transparent;border: none;"><svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" class="bi bi-x-circle text-primary_messages" viewBox="0 0 24 24"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"></path><path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"></path></svg></button></header><form method="dialog" onsubmit="closest('dialog').remove()"><div class="p-5 mb-4 bg-light rounded-3">
      <div class="container-fluid py-5">
        <h1 class="display-5 fw-bold">Welcome to xover!</h1>
        <p class="col-md-8 fs-4">It looks like login feature is enabled and requires a template.</p><p>Please create your templates in your own transformation file.</p><p>Starting with login.xslt is a good idea.</p>
        <a href="https://xover.dev" target="_blank">Show me how!</a>
      </div>
    </div></form></dialog>
    </xsl:template>                                                                                     
    <xsl:template match="text()|processing-instruction()|comment()"/>
</xsl:stylesheet>`);

xover.sources.defaults["loading.xslt"] = xover.xml.createDocument(`
<xsl:stylesheet version="1.0"                                                                           
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:js="http://panax.io/languages/javascript"
    xmlns="http://www.w3.org/1999/xhtml" exclude-result-prefixes="js">
    <xsl:output method="xml" indent="no" />
    <xsl:param name="js:icon"><![CDATA[[...document.querySelectorAll('link[type = "image/x-icon"]')].map(el => el && el.getAttribute("href"))[0]]]></xsl:param>
    <xsl:template match="node()">
    <div class="loading xo-loading" onclick="this.remove()" role="alert" aria-busy="true"/>
    </xsl:template>                                                                                     
    <xsl:template match="text()|processing-instruction()|comment()"/>
</xsl:stylesheet>`);

xover.sources.defaults["message.xslt"] = xover.xml.createDocument(`
<xsl:stylesheet version="1.0" 
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:xo="http://panax.io/xover"
  xmlns:xson="http://panax.io/xson"
  xmlns:html="http://www.w3.org/1999/xhtml"
  xmlns="http://www.w3.org/1999/xhtml"
  exclude-result-prefixes="xsl xo"
>
  <xsl:output method="xml"
     omit-xml-declaration="yes"
     indent="yes" standalone="no"/>

  <xsl:template match="/*">
    <dialog open="open" style="width: fit-content; max-width: 600px; margin: 0 auto; top: 25vh; padding: 1rem; overflow: auto; position: fixed; z-index: var(--zindex-modal, 1055); min-width: fit-content; max-width: 90%;" role="alertdialog"><header style="display:flex;justify-content: end;"><button type="button" formmethod="dialog" aria-label="Close" onclick="this.closest('dialog').remove();" style="background-color:transparent;border: none;"><svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" class="bi bi-x-circle text-primary_messages" viewBox="0 0 24 24"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"></path><path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"></path></svg></button></header><form method="dialog" onsubmit="closest('dialog').remove()"><h4 style="margin-left: 3rem !important;"><xsl:apply-templates/></h4></form></dialog>
  </xsl:template>

  <xsl:template match="html:*"><xsl:copy-of select="."/></xsl:template>
  <xsl:template match="xson:object/*"><li><strong><xsl:value-of select="name()"/>: </strong> <xsl:apply-templates select="text()"/></li></xsl:template>
</xsl:stylesheet>`);

xover.xml.Empty = function () {
	if (!(this instanceof xover.xml.Empty)) return new xover.xml.Empty();
	return xover.xml.createDocument();
}

xover.xml.safeEntities = {
	"<": "&lt;"
}

xover.xml.encodeEntities = function (text) {
	new_text = text;
	new_text = new_text.replace(/</g, xover.xml.safeEntities["<"]);
	return new_text;
}

xover.dom.setEncryption = function (dom, encryption) {
	encryption = (encryption || "UTF-7")
	if (typeof (dom.selectSingleNode) != 'undefined') {
		let meta_encoding = dom.selectSingleNode('//*[local-name()="meta" and @http-equiv="Content-Type" and not(contains(@content,"' + encryption + '"))]');
		if (meta_encoding) {
			meta_encoding.setAttributeNS(null, "content", "text/html; charset=" + encryption);
		}
	} else {
		let metas = dom.querySelectorAll('meta[http-equiv="Content-Type"]');
		if (metas.length && metas[0].content.indexOf(encryption) != -1) {
			metas[0].content.content = "text/html; charset=" + encryption
		}
	}
}

xover.dom.refresh = async function () {
	let { forced } = (arguments[0] || {});
	if (forced) {
		xover.stores.active.sources.clear(true);
	}
	return xover.stores.active.render(forced);
}

Object.defineProperty(xover.dom.refresh, 'interval', {
	value: function (seconds) {
		let self = this;
		//xover.session.live.running = live;
		let refresh_rate;
		let _seconds = seconds;
		this.seconds = _seconds;
		if (this.Interval) window.clearInterval(this.Interval);
		if (seconds == 0) {
			window.console.info('Auto refresh stopped.');
		} else {
			window.console.info(`Starts refresh of ${xover.stores.active.tag} for every ${seconds} seconds.`);
		}
		if (!seconds) return;

		refresh_rate = (refresh_rate || 5);
		refresh_rate = (refresh_rate * 1000);
		let refresh = async function () {
			if (!this.seconds) {
				if (this.Interval) window.clearInterval(this.Interval);
				window.console.info('Auto refresh stopped.');
				return;
			}
			window.console.info('Checking for changes in session...');
			await xover.dom.refresh({ forced: true });
		};

		self.Interval = setInterval(function () {
			refresh.apply(self)
		}, refresh_rate);
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.dom.refresh, 'stop', {
	value: function () {
		xover.dom.refresh.seconds = undefined;
		if (xover.dom.refresh.Interval) {
			window.clearInterval(xover.dom.refresh.Interval);
			xover.dom.refresh.Interval = undefined;
		}
		window.console.info('Auto refresh stopped.');
	},
	writable: false, enumerable: false, configurable: false
});

xover.dom.clear = function (target) {
	if (target === undefined) {
		target = document.querySelector('body');
	} else if (typeof (target) == "string") {
		target = document.querySelector(target);
	}
	if (!(target && target.innerHTML)) return;
	target.innerHTML = '';
}

xover.data.getFirstRecord = function (xml) {
	let oXML = xover.xml.createDocument(xover.stores.active);
	try {
		return oXML.selectSingleNode('/*/*[1]');
	} catch (e) {
		for (let nodeItem = oXML.childNodes.length; nodeItem > 0; --nodeItem) {
			let nodeElement = oXML.childNodes[nodeItem - 1];
			if (nodeElement.nodeType == 1) {
				return nodeElement.firstElementChild; //Equivalente a /*/*[1]
			}
		}
	}
}

xover.Store = function (xml, ...args) {
	if (!(this instanceof xover.Store)) return new xover.Store(xml, args[0]);
	let self = this;
	let store = this;
	let _this_arguments = args;
	if (!(xml instanceof Document)) return Promise.reject(`A Store should be created with a document`);
	let __document = xml;
	// Observe store documents before seeding or fetching can mutate them.
	__document.observe();
	if (__document.source instanceof xover.Source && !__document.source.hasOwnProperty("save")) {
		Object.defineProperty(__document.source, 'save', {
			value: async function () {
				xover.storehouse.write('sources', __document.source.pathname, __document);
			},
			writable: false, enumerable: false, configurable: false
		})
	}
	let _undo = [];
	let _redo = [];
	let config = args[0] && args[0].constructor === {}.constructor && args[0] || {};
	let _tag;
	let _hash = config && config['hash'] || undefined;
	let _store_url = xover.URL(config['tag']);
	let [hash, _searchParams = ''] = _store_url.hash.split("?");
	_store_url.hash = hash;
	_store_url.search = _searchParams || _store_url.search;
	let _suspense, _resume, _reject;
	let _store_stylesheets = [];
	let _sources = new Proxy({}, {
		get: function (self, key) {
			if (key in self) {
				return self[key];
			}
			self[key] = self[key] || xover.sources[key];//.cloneNode(true)
			//if (!self.hasOwnProperty(key)) {
			//    self[key] = self[key] || xover.sources[key].cloneNode(true);
			//}
			//if (self[key] instanceof Document) {
			//    self[key].store = store;
			//}
			return self[key];
		},
		set: function (self, key, value) {
			return self[key] = value //|| target[name]; //Ahora se permite que se asigne undefined para que funcione el método clear.
		}
	});

	let _async_save;
	if (!this.hasOwnProperty('save')) {
		Object.defineProperty(this, 'save', {
			value: async function (key) {
				const tag = key === undefined ? store.tag : key;
				if (typeof tag !== 'string' || !tag.trim()) throw new TypeError('Store.save requires a non-empty store tag');
				if (tag !== store.tag) xover.stores[tag] = store;
				return await xover.storehouse.write('sources', tag, __document);
			},
			writable: false, enumerable: false, configurable: false
		})
	}

	if (!this.hasOwnProperty('source')) {
		Object.defineProperty(this, 'source', {
			get: function () {
				return __document.source
			}
		});
	}

	if (!this.hasOwnProperty('definition')) {
		Object.defineProperties(this, {
			suspense: {
				get: function () {
					if (!_suspense) {
						_suspense = new Promise((resolve, reject) => {
							_resume = resolve;
							_reject = reject;
						});
					}
					return _suspense;
				},
				enumerable: false,
				configurable: false
			},
			resume: {
				value: function (value) {
					let suspense = _suspense;
					let resolve = _resume;
					if (!suspense) return;
					_suspense = _resume = _reject = undefined;
					resolve?.(value);
					return suspense;
				},
				enumerable: false,
				configurable: false
			},
			reject: {
				value: function (reason) {
					let suspense = _suspense;
					let reject = _reject;
					if (!suspense) return;
					_suspense = _resume = _reject = undefined;
					reject?.(reason);
					return suspense;
				},
				enumerable: false,
				configurable: false
			}
		});
		Object.defineProperty(this, 'definition', {
			get: function () {
				return this.source.definition;
			}
		});
	}

	if (!this.hasOwnProperty('get')) {
		Object.defineProperty(this, 'get', {
			value: function (name) {
				return __document.selectFirst(`//*[@name="${name}"]`)
			}, writable: true
		});
	}

	if (!this.hasOwnProperty('remove')) {
		Object.defineProperty(this, 'remove', {
			value: function () {
				delete xover.stores[_tag];
			}
		});
	}

	if (!this.hasOwnProperty('clear')) {
		Object.defineProperty(this, 'clear', {
			value: function () {
				delete __document.clear();
			}
		});
	}

	Object.defineProperty(_sources, 'clear', {
		value: function (forced) {
			for (let [, document] of Object.entries(this)) {
				document.source.clear()
			}
			xover.site.sections.filter(section => section.store === xover.stores.active).forEach(section => [(section.stylesheet || {}).source].filter(source => source).pop().delete());
			return _sources;
		},
		writable: false, enumerable: false, configurable: false
	})

	Object.defineProperty(_sources, 'load', {
		value: async function (list) {
			//store.state.loading = true;
			let stylesheets = await Promise.all(store.stylesheets.getDocuments().map(async document => await document.ready && document));
			return stylesheets;
		},
		writable: false, enumerable: false, configurable: false
	})

	Object.defineProperty(_sources, 'reload', {
		value: async function () {
			_sources.clear(true);
			store.render();
			return _sources;
		},
		writable: false, enumerable: false, configurable: false
	})

	Object.defineProperty(_sources.reload, 'interval', {
		value: function (seconds) {
			let self = this;
			//xover.session.live.running = live;
			let refresh_rate;
			this.paused = false;
			let _seconds = (seconds || 3);
			this.seconds = _seconds;
			if (self.Interval) {
				window.clearInterval(self.Interval);
				self.Interval = undefined;
			}
			if (seconds == 0) {
				window.console.info('Auto refresh stopped.');
				return;
			} else {
				window.console.info(`Start refresh of ${xover.stores.active.tag} for every ${this.seconds} seconds.`);
			}

			refresh_rate = this.seconds;
			refresh_rate = (refresh_rate * 1000);
			let refresh = async function () {
				if (!this.seconds) {
					if (this.Interval) window.clearInterval(this.Interval);
					window.console.info('Auto refresh stopped.');
					return;
				}
				if (!this.paused) {
					window.console.info('Checking for changes in session...');
					this();
					store.render();
				}
			};

			self.Interval = setInterval(function () {
				if (!self.interval.hasOwnProperty('stop')) {
					Object.defineProperty(self.interval, 'stop', {
						value: function () {
							self.seconds = undefined;
							if (self.Interval) {
								window.clearInterval(self.Interval);
								self.Interval = undefined;
							}
							delete self.interval["stop"];
							delete self.interval["pause"];
							delete self.interval["continue"];
							window.console.info('Auto refresh stopped.');
						},
						writable: false, enumerable: false, configurable: true
					});
				}
				if (!self.interval.hasOwnProperty('pause')) {
					Object.defineProperty(self.interval, 'pause', {
						value: function () {
							self.paused = true;
							if (!self.interval.hasOwnProperty('continue')) {
								Object.defineProperty(self.interval, 'continue', {
									value: function () {
										self.paused = false;
										delete self.interval["continue"];
									},
									writable: false, enumerable: false, configurable: true
								});
							}
							window.console.info('Auto refresh paused.');
						},
						writable: false, enumerable: false, configurable: true
					});
				}
				refresh.apply(self)
			}, refresh_rate);
		},
		writable: false, enumerable: false, configurable: false
	});

	//for (let endpoint in xover.manifest.server) {
	//    Object.defineProperty(store, endpoint, {
	//        value: async function (...arguments) {
	//            let args = arguments;
	//            if (args.length === 1) {
	//                if (args[0].apply) {
	//                    args = args[0].apply(store, args);
	//                }
	//                if (!args) { console.error(`Method ${endpoint} should be executed with arguments.`) }
	//            }
	//            return xover.server[endpoint].apply(store, args);
	//        },
	//        writable: true, enumerable: false, configurable: true
	//    });
	//}

	var _isActive = undefined;

	let state = new Proxy({}, {
		get: function (target, key) {
			return (xover.site.state[_tag] || {})[key];
			//if (!__document.documentElement) return target[key];
			//try {
			//    return JSON.parse(__document.documentElement.getAttribute(`state:${key}`)) //key in target && target[key];
			//} catch (e) {
			//    return (__document.documentElement.getAttribute(`state:${key}`));
			//}
		},
		set: function (target, key, value) {
			if (value && ['function'].includes(typeof (value))) {
				throw (new Error('State value is not valid type'));
			}
			//let old_value = store.state[key]
			//if (old_value == value) return;
			//target[key] = value;
			//if (!__document.documentElement) return;
			//__document.documentElement.setAttributeNS(xover.spaces["state"], `state:${key}`, value);
			xover.site.state[_tag] = xover.site.state[_tag] || {};
			xover.site.state[_tag][key] = value;
			xover.site.sections.map(el => [el, el.stylesheet]).filter(([el, stylesheet]) => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'store-state:${key}')]`)).forEach(([el]) => el.render());
		}
	})

	Object.defineProperty(this, 'state', {
		get: function () {
			return state;
		}, set: function () {
			throw ("Store's state is static and can't be overwriten.")
		}
	})

	__document.status = "loading"

	Object.defineProperty(this, 'sources', {
		get: function () {
			_sources.merge(this.stylesheets.reduce((obj, curr) => { obj[curr.href] = _sources[curr.href]; return obj }, {}));
			return _sources;
		}
	})

	Object.defineProperty(this, 'tag', {
		get: function () {
			return _tag;
		},
		set: function (input) {
			return _tag = input;
		}
	})

	Object.defineProperty(this, 'hash', {
		get: function () {
			return [_hash, xover.manifest.getSettings(this, 'hash').pop(), self.tag || ''].coalesce();
			/*return '#' + Array.prototype.coalesce(_hash, __document.documentElement && Array.prototype.coalesce(__document.documentElement.getAttributeNS("http://panax.io/xover", "hash"), __document.documentElement.getAttributeNS("http://panax.io/xover", "tag"), __document.documentElement.localName.toLowerCase()), _tag).split(/^#/).pop();*/
		},
		set: function (input) {
			//if (__document.documentElement) {
			//    __document.documentElement.setAttributeNS(xover.spaces["x"], "xo:hash", input);
			//}
			_hash = input;
			xover.site.hash = _hash;
		}
	});

	Object.defineProperty(this, 'searchParams', {
		get: function () {
			return this.url.searchParams;
		}
	});

	Object.defineProperty(this, 'url', {
		get: function () {
			return __document.url || _store_url
		}
	});

	Object.defineProperty(this, 'href', {
		get: function () {
			return this.url.href

		}
	});

	Object.defineProperty(this, 'snapshots', {
		get: function () {
			return _undo;
		}
	});

	Object.defineProperty(this, 'findById', {
		value: function (xid) {
			return __document.selectSingleNode('//*[@xo:id="' + xid + '"]')
		}
	});

	Object.defineProperty(this, 'takeSnapshot', {
		value: function () {
			_undo.push(__document.cloneNode(true));
			_redo = [];
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'undo', {
		value: function () {
			let snapshot = _undo.pop();
			if (snapshot) {
				_redo.unshift(__document.cloneNode(true));
				__document = snapshot;
				//__document.store = this;
				//xover.dom.refresh({ trigger_bindings: false })
				this.render(/*true*/);
			}
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'redo', {
		value: function () {
			let snapshot = _redo.shift();
			if (snapshot) {
				_undo.push(__document.cloneNode(true));
				__document = snapshot;
				//__document.store = this;
				//xover.dom.refresh({ trigger_bindings: false })
				this.render(/*true*/);
			}
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'contains', {
		value: function (node) {
			return node && (self === node || node.nodeType && __document.contains(node)) || false
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'document', {
		get: function () {
			if (!__document) {
				__document = (__document || xover.xml.createDocument(""));
			}
			__document.store = this;
			return __document;
		},
		set: function (input) {
			//input.href = input.href || __document.href;
			//input.url = input.url || __document.url;
			//__document = input;
			//if (typeof (input) == 'string') {
			//    __document = xover.xml.createDocument(input)
			//}
			//if (__document.documentElement) {
			//    __document.documentElement.setAttributeNS(xover.spaces["x"], "xo:tag", (this.tag.replace(/^#/, '') || ""));
			//    //__document.documentElement.setAttributeNS(xover.spaces["state"], "state:refresh", "true");
			//}
			//xover.stores[this.tag] = self;
			if (!(input instanceof Document)) {
				return Promise.reject(`Invalid input document for store`)
			}
			input.seed();
			if (input instanceof Document) {
				__document.replaceBy(input)
			} else {
				__document = input;
			}
			__document.observe();
			//let store = self;
			//const distinctMutations = function (mutations) {
			//    return mutations.filter((mutation, index, self) => {
			//        const matchingMutation = self.find((otherMutation) => {
			//            return (
			//                otherMutation.type === mutation.type &&
			//                otherMutation.target === mutation.target &&
			//                otherMutation.attributeName === mutation.attributeName &&
			//                otherMutation.attributeNamespace === mutation.attributeNamespace
			//            );
			//        });
			//        return matchingMutation === mutation;
			//    });
			//}

			//const callback = async (mutationList) => {
			//    let observer = __document.observer;
			//    if (observer && observer.disconnected) return;
			//    if (event) await xover.delay(1);
			//    mutationList = mutationList.filter(mutation => !mutation.target.silenced && !mutation.target.disconnected && !(mutation.type == 'attributes' && mutation.target.getAttributeNS(mutation.attributeNamespace, mutation.attributeName) === mutation.oldValue || mutation.type == 'childList' && [...mutation.addedNodes, ...mutation.removedNodes].filter(item => !item.nil).length == 0) && !["http://panax.io/xover", "http://www.w3.org/2000/xmlns/"].includes(mutation.attributeNamespace))//.filter(mutation => !(mutation.target instanceof Document));
			//    //mutationList = distinctMutations(mutationList); //removed to allow multiple removed nodes
			//    if (!mutationList.length) return;
			//    if (event && event.type == 'input') {
			//        event.srcElement.preventChangeEvent = true;
			//    }
			//    if (event && event.type == 'change' && event.srcElement.preventChangeEvent) {
			//        event.srcElement.preventChangeEvent = undefined;
			//    }
			//    let sections_to_render = xover.site.sections.filter(section => section.store === self && !(section.matches(".xo-static")));

			//    mutated_targets = new Map();
			//    //for (let mutation of mutationList) {
			//    //    let inserted_ids = [];
			//    //    let target = mutation.target instanceof Text && mutation.target.parentNode || mutation.target;
			//    //    let value = mutated_targets.get(target) || {};
			//    //    if (mutation.target instanceof Text) {
			//    //        value.texts = value.texts || new Map();
			//    //        if (!value.texts.has(mutation.target)) {
			//    //            value.texts.set(mutation.target, `${mutation.target}`)
			//    //        }
			//    //    } else if (mutation.type == "attributes") {
			//    //        value.attributes = value.attributes || new Map();
			//    //        let attr = target.getAttributeNodeNS(mutation.attributeNamespace, mutation.attributeName);
			//    //        if (!attr) {
			//    //            attr = target.createAttributeNS(mutation.attributeNamespace, mutation.attributeName, null);
			//    //        }
			//    //        if (attr.value !== mutation.oldValue) {
			//    //            value.attributes.set(attr, mutation.oldValue)
			//    //        }
			//    //    }
			//    //    value.removedNodes = value.removedNodes || [];
			//    //    value.removedNodes.push(...mutation.removedNodes);
			//    //    value.addedNodes = value.addedNodes || [];
			//    //    value.addedNodes.push(...mutation.addedNodes);
			//    //    mutated_targets.set(target, value);
			//    //    [...mutation.addedNodes].forEach((addedNode) => {
			//    //        inserted_ids = inserted_ids.concat(addedNode.selectNodes(`.//@xo:id`).map(node => node.value));
			//    //    })
			//    //}
			//    for (let section of sections_to_render) {
			//        section.render()
			//    }

			//    if (mutationList.filter(mutation => mutation.target instanceof Document && mutation.type === 'childList' && [...mutation.removedNodes, ...mutation.addedNodes].find(el => el instanceof ProcessingInstruction)).length) {
			//        self.render()
			//    }
			//};

			//const config = { characterData: true, attributes: true, childList: true, subtree: true, attributeOldValue: true, characterDataOldValue: true };
			//const mutation_observer = new MutationObserver(callback);
			//mutation_observer.observe(__document, config);
			//const _observer = {}
			//Object.defineProperty(self, 'observer', {
			//    get: function () {
			//        return _observer;
			//    }
			//})
			//if (!self.observer.hasOwnProperty('disconnect')) {
			//    Object.defineProperty(self.observer, 'disconnect', {
			//        value: function (ms = 2) {
			//            let mutations = mutation_observer.takeRecords()
			//            mutation_observer.disconnect();
			//            if (ms || mutations.length) {
			//                xover.delay(ms || 2).then(async () => {
			//                    ms && mutation_observer.observe(__document, config);
			//                    mutations.length && callback(mutations);
			//                });
			//            }
			//        },
			//        writable: false, enumerable: false, configurable: false
			//    });
			//}
			//if (!self.observer.hasOwnProperty('connect')) {
			//    Object.defineProperty(self.observer, 'connect', {
			//        value: function () {
			//            mutation_observer.observe(__document, config);
			//        },
			//        writable: false, enumerable: false, configurable: false
			//    });
			//}
		}
	})

	Object.defineProperty(this, 'childNodes', {
		get: function () {
			return this.document.childNodes;
		}
	})

	Object.defineProperty(this, 'request', {
		get: function () {
			return this.document.request;
		}
	})

	Object.defineProperty(this, 'abort', {
		get: function () {
			return this.request.abort;
		}
	})

	Object.defineProperty(this, 'documentElement', {
		get: function () {
			//if (__document.documentElement) {
			return __document.documentElement;
			//} else if (__document.source) {
			//    __document.store = store;
			//    return __document.fetch()/*new Promise(async resolve => {
			//        await this.initialize();
			//        resolve(__document.documentElement);
			//    })*/;
			//}
		}
	})

	Object.defineProperty(this, 'load', {
		value: async function (input) {
			throw (new Error("Load method is deprecated"));
		}
	});

	Object.defineProperty(this, 'disconnect', {
		value: async function () {
			__document.disconnect()
		}
	});

	Object.defineProperty(this, 'connect', {
		value: async function () {
			__document.connect()
		}
	});

	let _render_manager;
	Object.defineProperty(this, 'isRendering', {
		get: function () {
			return !!(_render_manager instanceof Promise);
		}
	});

	Object.defineProperty(this, 'seed', {
		value: function () {
			let start_date = new Date();
			let data = this.document;
			if (data.documentElement instanceof HTMLHtmlElement) return;
			return data.seed();
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'addStylesheet', {
		value: async function (definition, refresh = false) {
			let style_definition, pi;
			let document = (this.document || this);
			if (definition instanceof ProcessingInstruction) {
				pi = definition;
			}
			else if (definition.constructor === {}.constructor) {
				definition = xover.json.merge({ type: 'text/xsl' }, definition);
				style_definition = xover.json.toAttributes(definition);
				pi = document.createProcessingInstruction('xml-stylesheet', style_definition);
				//pi.document.then(document => document.parentNode = store);
			} else {
				throw (new Error("Not a valid stylesheet"));
			}
			pi.store = store;
			Object.defineProperty(pi, 'parentNode', {
				value: store,
				writable: true, enumerable: false, configurable: true
			});
			if (!(_store_stylesheets.find(el => el.isEqualNode(pi)) || document.stylesheets.find(el => el.isEqualNode(pi)))) {
				_store_stylesheets.push(pi);
			}
			if (refresh) {
				store.render();
			}
			let stylesheet = this.getStylesheet(definition.href);
			return stylesheet;//.document.documentElement && stylesheet.document || stylesheet.document.fetch();
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'removeStylesheet', {
		value: async function (definition_or_stylesheet) {
			let style_definition, pi;
			let document = (this.document || this);
			if (definition_or_stylesheet instanceof ProcessingInstruction) {
				pi = definition_or_stylesheet;
			}
			else if (definition_or_stylesheet.constructor === {}.constructor) {
				pi = this.document.getStylesheet(definition_or_stylesheet.href);
			} else {
				throw (new Error("Not a valid stylesheet"));
			}
			_store_stylesheets = _store_stylesheets.filter(el => !el.isEqualNode(pi));
			if (pi.ownerDocument.getStylesheet(pi)) {
				pi.remove();
			}
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'stylesheets', {
		get: function () {
			let stylesheets_nodes = _store_stylesheets.concat(__document.stylesheets);
			Object.defineProperty(stylesheets_nodes, 'getDocuments', {
				value: function () {
					let docs = []
					for (let stylesheet of this) {
						docs.push(stylesheet.document);
					}
					return docs;
				},
				writable: false, enumerable: false, configurable: false
			});

			Object.defineProperty(stylesheets_nodes, 'toJSON', {
				value: function () {
					let json = []
					for (let stylesheet of this) {
						json[stylesheet.href] = stylesheet
					}
					return json;
				},
				writable: false, enumerable: false, configurable: false
			});

			return new Proxy(stylesheets_nodes, {
				get: function (target, prop) { //para búsquedas por href
					if (prop in target) {
						return target[prop];
					}
					return target.find(stylesheet => stylesheet.href == prop);
				}
			})
			return stylesheets_nodes
		}
	});

	Object.defineProperty(this, 'getStylesheet', {
		value: function (href) {
			return store.stylesheets.find(stylesheet => stylesheet.href === href)
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'toString', {
		value: function (href) {
			let doc = __document.cloneNode(true);
			_store_stylesheets.reverse().forEach(stylesheet => doc.prepend(stylesheet));
			return doc.toString();
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'toClipboard', {
		value: function (href) {
			let doc = __document.cloneNode(true);
			_store_stylesheets.reverse().forEach(stylesheet => doc.prepend(stylesheet));
			return doc.toClipboard();
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'fetch', {
		value: async function (...args) {
			await __document.fetch(...args);
			await self.initialize();
		},
		writable: false, enumerable: false, configurable: false
	});

	Object.defineProperty(this, 'initialize', {
		value: async function () {
			for (let stylesheet of _store_stylesheets.filter(stylesheet => stylesheet.role == 'init' && !__document.selectSingleNode(`comment()[.="Initialized by ${stylesheet.href}"]`))) {
				let _document_stylesheet = __document.stylesheets[stylesheet.href];
				if (_document_stylesheet) {
					_document_stylesheet.replaceBy(__document.createComment('Initialized by ' + stylesheet.href));
				}

				let new_document = __document.transform(await stylesheet.document.fetch());
				if ((((new_document.documentElement || {}).namespaceURI || '').indexOf("http://www.w3.org") == -1)) {
					/*La transformación no debe regresar un html ni otro documento del estándar*/
					__document.replaceBy(new_document);
				} else {
					delete stylesheet["role"];
					__document.addStylesheet(stylesheet);
					console.warn("Initial transformation shouldn't yield a html or any other document from the w3 standard.");
				}
			}
			if (((store.documentElement || {}).namespaceURI || '').indexOf("http://www.w3.org") == -1) {
				store.seed();
			}
		},
		writable: false, enumerable: false, configurable: false
	});

	if (!__document) throw (new Error("__document is empty"));
	if (typeof (__document) == 'string') {
		__document = xover.xml.createDocument(__document)
	}

	let render_manager = new Map()
	Object.defineProperty(this, 'ready', {
		get: async function () {
			// TODO: make sure a saved version is avaiable at storehouse from request's fetch
			//render_manager.set(__document, render_manager.get(__document) || xover.delay(1).then(async () => {
			//    !__document.firstChild && await xover.storehouse.read('sources', store.tag).then((stored_document) => {
			//        if (!__document.firstChild && stored_document && stored_document.firstChild) {
			//            __document = stored_document;
			//            xover.sources[store.tag] = __document;
			//            //__document.replaceContent(...stored_document.childNodes)
			//        }
			//    });
			//    return Promise.resolve(__document)
			//}).catch((e) => {
			//    return Promise.reject(e)
			//}).finally(async () => {
			//    render_manager.delete(__document);
			//}));
			//await render_manager.get(__document);
			await __document.ready;
			await __document.observe();
			await this.initialize();
			return __document
		}
	});
	Object.defineProperty(this, `render`, {
		value: async function (target) {
			await xover.ready;
			let progress;
			let tag = self.tag;
			let context = instanceOf.call(target, Request) ? { request: target } : target && target.constructor === Object ? target : { target };
			target = context.target;
			let request = context.request;

			const active_view = !target && xover.stores.active === self;
			const active_section = target?.matches?.('[xo-source="active"],[xo-store="active"]');
			let render_key = target || self;
			render_manager.set(render_key, render_manager.get(render_key) || xover.delay(1).then(async () => {
				if (!__document.firstChild) {
					await self.ready;
				}
				if ((active_view || active_section) && xover.stores.active !== self) return [];
				if (xover.stores.active === self) {
					xover.site.hash = self.hash// + self.url.search; // TODO: make sure search part is present in hash
				}
				let document = __document//.cloneNode(true);
				!target && xover.site.sections.filter(section => self.contains(section.store)).map(section => section.render())
				let before_event = new xover.listener.Event('beforeRender', { store: this, tag, document }, this);
				window.dispatchEvent(before_event);
				if (before_event.defaultPrevented) return Promise.resolve(window.document.createComment("ack:no-content"));
				let source = (target || {}).nodeType === Node.ELEMENT_NODE && (target.getAttributeNode("xo-stylesheet") || target.getAttributeNode("xo-source")) || undefined;
				let source_document = (source || {}).nodeType === Node.ATTRIBUTE_NODE && source.value && xover.sources[source.value] || undefined;
				source_document && await source_document.ready;
				//if (source_document === __document) return;
				//TODO: considerar que el source_documento puede no terminar de resolverse por autenticación o no se encuentra y puede devolver un comment 404 (no haces nada o haces Promise.reject) o (401 por lo que habría que esperar que se termine de resolver). ESto se aplica aquí o en el render del xml para unificar lógica.
				const invocation_stylesheet = context.document || context.href || source && source.name === "xo-stylesheet";
				let stylesheets = target && invocation_stylesheet
					? [{ ...context, target, href: context.href || source && source.value, document: context.document || source_document && (source_document.document || source_document), store: self }]
					: xover.manifest.getSettings(this, 'stylesheets');
				stylesheets = stylesheets.length ? stylesheets : this.stylesheets.map(stylesheet => stylesheet.data).map(data => xover.json.fromAttributes(data)).filter(stylesheet => stylesheet.href);
				stylesheets = stylesheets.length ? stylesheets : document.stylesheets.map(stylesheet => stylesheet.data).map(data => xover.json.fromAttributes(data)).filter(stylesheet => stylesheet.href);
				// A stylesheet without an explicit target renders where this store was
				// initialized; an explicit target declared by its PI still wins.
				stylesheets = stylesheets.map(stylesheet => !stylesheet.target && target
					? { ...stylesheet, target }
					: stylesheet);
				//target = target || (xover.manifest.getSettings(this, 'target') || [])[0];
				if (/*target && */!stylesheets.length) {
					stylesheets = [{ target: target || (xover.manifest.getSettings(this, 'target') || [])[0], store: self }];
					//return xover.site.sections.filter(section => section.store === self).map(section => section.render());
				}
				if (active_view || active_section) stylesheets = stylesheets.map(stylesheet => ({ ...stylesheet, activeView: active_view, activeSection: active_section }));
				let renders = await XMLDocument.prototype.render.call(self, stylesheets);
				renders = [renders].flat(Infinity);
				renders = await Promise.all(renders);
				return renders;
			}).then((...renders) => {
				window.dispatchEvent(new xover.listener.Event('domLoaded', { targets: renders }, this));
				return renders.flat().filter(el => el)
			}).catch((e) => {
				let tag = self.tag;
				e = e || {}
				if (e instanceof Response || e instanceof Node || e instanceof Error || typeof (e) === 'string') {
					if ([401].includes(e.status) && e.statusText) {
						console.error(e.statusText)
					} else {
						return Promise.reject(e);
					}
				} else {
					//e = e instanceof Error && e || e.message || e || `Couldn't render store ${tag}`
					return Promise.reject();
				}
			}).finally(async () => {
				//xover.site.restore();
				render_manager.delete(render_key);
				progress = await progress || [];
				progress.forEach(item => item.remove());
			}));
			return render_manager.get(render_key);
		},
		writable: true, enumerable: false, configurable: false
	});
	Object.defineProperty(this.render, `manager`, { value: render_manager })

	for (let prop of ['$', '$$', 'cloneNode', 'normalizeNamespaces', 'querySelector', 'querySelectorAll', 'selectSingleNode', 'selectNodes', 'select', 'single', 'selectFirst', 'evaluate', 'getStylesheets', 'createProcessingInstruction', 'firstChild', 'firstElementChild', 'insertBefore', 'resolveNS', 'xml']) {
		let prop_desc = Object.getPropertyDescriptor(__document, prop);
		if (!prop_desc) {
			continue
		} else if (prop_desc.value) {
			Object.defineProperty(this, prop, {
				value: function () { return __document[prop].apply(__document, arguments) }
				, enumerable: true, configurable: false
			});
		} else if (prop_desc.get) {
			Object.defineProperty(this, prop, {
				get: function () { return __document[prop] }
				, enumerable: true, configurable: false
			});
		}
	}
	this.document = __document;
	let source = __document.source;
	_tag = config['tag'] || source && source.tag || this.generateTag.call(this, __document) || xover.cryptography.generateUUID();
	//_tag = _tag.split(/\?/)[0];
	//this.seed();
	xover.manifest.getSettings(this, 'stylesheets').flat().forEach(stylesheet => store.addStylesheet(stylesheet, false));
	//window.dispatchEvent(new xover.listener.Event('storeLoaded', { store: this }, this));
	xover.stores[_tag] = this;
	return this;
}

Object.defineProperty(xover.Store.prototype, 'tags', {
	get: function () {
		let tags = new Set();
		if (!Object.hasOwnProperty(this, "tags")) {
			Object.defineProperty(this, 'tags', {
				get: function () {
					let hash = this.tag;
					hash && tags.add('#' + hash.replace(/^#/, '').split(/#|\?/)[0]);
					return tags;
				}
			})
		}
		return tags;
	}
})


xover.Store.prototype.onLoad = function () {
	console.log("Do nothing");
}

Object.defineProperty(xover.Store.prototype, 'reload', {
	value: async function () {
		let key = this.tag;
		if (key) {
			let store = await xover.storehouse.sources;
			await store.delete(key)
		}
		this.document.reload()
	},
	writable: false, enumerable: false, configurable: false
})

Object.defineProperty(xover.Store.prototype, 'fetch', {
	value: async function (input) {
		this.source.fetch();
	}
})

Object.defineProperty(xover.Store.prototype, 'isActive', {
	get: function () {
		return (this === xover.stores.active || xover.site.activeTags().includes(this.tag) || this.isRendered || !window.document.querySelector("[xo-source]"));
	},
	set: function (input) {
		if (input) {
			history.state.active = this.tag;
		} else {
			delete history.state.active;
		}
	}
});

Object.defineProperty(xover.Store.prototype, 'isRendered', {
	get: function () {
		return !!document.querySelector(`[xo-source="${this.tag}"]`);
	}
});

Object.defineProperty(xover.Store.prototype, 'find', {
	value: function (reference) {
		if (!reference) return null;
		let ref = reference;
		if (typeof (reference) == "string") {
			ref = this.document.selectSingleNode('//*[@xo:id="' + reference + '" ]')
			if (!ref) {
				ref = this.document.selectSingleNode(reference)
			}
		}
		if (!ref) return;
		let exists = false;
		let return_value;
		if (this.document.contains(ref) || ref.nodeType == 2 && this.document.contains(ref.selectSingleNode('..'))) {
			return ref;
		}
		if (ref.nodeType == 2) {
			return this.document.selectSingleNode('//*[@xo:id="' + (ref.ownerElement || document.createElement('p')).getAttributeNS("http://panax.io/xover", "id") + '"]/@' + ref.name);
		} else {
			return (this.document.selectSingleNode('//*[@xo:id="' + (ref.documentElement || ref instanceof Element && ref || document.createElement('p')).getAttributeNS("http://panax.io/xover", "id") + '"]')); // || xover.stores.active.selectSingleNode(xover.xml.getXpath(ref))
		}
	},
	writable: false, enumerable: false, configurable: false
});

xover.Store.prototype.generateTag = function (document) {
	if (!(document && document.documentElement)) {
		return xover.cryptography.generateUUID()
	}
	return (document.documentElement && (document.documentElement.getAttributeNS("http://panax.io/xover", "tag") || document.documentElement.getAttributeNS("http://panax.io/xover", "id") || document.documentElement.localName.toLowerCase())).split(/^#/).pop();
}

xover.xml.getAttributeParts = function (attribute = "") {
	let name, prefix;
	if (attribute instanceof Attr) {
		prefix = attribute.prefix;
		name = attribute.localName;
	} else {
		[name, prefix] = attribute.split(':', 2).reverse();
	}
	return { "prefix": prefix, "name": name }
}

xover.post = {}
xover.post.to = async function (request, payload, settings = {}) {
	settings["body"] = payload;
	return xover.fetch(request, settings);
}

xover.xml.fromCSV = function (csv, settings = {}) {
	let { dataset = "dataset", row = "row", cell = "cell" } = settings;
	let xml = xover.xml.createDocument(`<${dataset}><${row}>` + csv.replace(new RegExp('(,|\n|^)("(?:(?:"")*[^"]*)*"|[^",\n]*|(?:\n|$))', 'g'), `</${row}>$1<${row}><${cell}>$2</${cell}>`).replace(new RegExp(`</${row}>,<${row}>`, 'ig'), '').replace(new RegExp(`<(${cell})>"([^"]*)"</\\1>`, 'ig'), `<$1>$2</$1>`) + `</${row}></${dataset}>`);
	xml.selectNodes('*/*[1]').removeAll();
	return xml
}

xover.json.toXML = function (json) {
	if (typeof (json) == "string") {
		json = json.replace(/\r\n/g, "")
	} else if (json.constructor == {}.constructor || json.constructor == [].constructor) {
		json = JSON.stringify(json);
	} else {
		throw (new Error("Not a valid json"));
	}
	let raw_xson = xover.xml.createDocument(
		xover.string.replace(
			xover.string.replace(
				xover.string.replace(
					xover.string.replace(
						xover.string.replace(
							xover.string.replace(
								xover.string.replace(
									xover.string.replace(
										xover.string.replace(
											xover.string.replace(xover.string.replace(xover.string.replace(xover.string.replace(json.replace(/</g, '&lt;'), '\\t', '<t/>', 1), '\\n', '<r/>', 1), '\\r', '<r/>', 1), ',', '<c/>', 1)
											, '&', '&amp;')
										, '\\(.)', '<e>$1</e>', 1)
									, '[', '<l>')
								, ']', '</l>')
							, '{', '<o>')
						, '}', '</o>')
					, '"([^"]+?)"\\:\\s*', '<a>$1</a>', 1)
				, '\\s', '<s/>', 1)
			, '<l>([^<]+)</l>', '<l>$1</l>', 1)
	);

	let reformated_xson = raw_xson.transform(xover.xml.createDocument(`<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="" version="1.0" id="raw_json_compatibility">
	<xsl:variable name="node_name">olsc</xsl:variable>
	<xsl:variable name="translate-o">{[ ,</xsl:variable>
	<xsl:variable name="translate-c">}] </xsl:variable>
	<xsl:template match="/">
		<xsl:apply-templates/>
	</xsl:template>
	<xsl:template match="*" mode="value">
		<xsl:copy>
			<xsl:copy-of select="@*"/>
			<xsl:apply-templates/>
		</xsl:copy>
	</xsl:template>
	<xsl:template match="o|l|c" mode="value">
		<xsl:param name="is_string" select="false()"/>
		<xsl:value-of select="translate(name(),$node_name,$translate-o)"/>
		<xsl:apply-templates select="(text()|*)[1]" mode="value">
			<xsl:with-param name="is_string" select="$is_string"/>
		</xsl:apply-templates>
		<xsl:value-of select="translate(name(),$node_name,$translate-c)"/>
		<xsl:apply-templates select="(following-sibling::text()|following-sibling::*)[1]" mode="value">
			<xsl:with-param name="is_string" select="$is_string"/>
		</xsl:apply-templates>
	</xsl:template>
	<xsl:template match="s" mode="value">
		<xsl:param name="is_string" select="false()"/>
		<xsl:value-of select="' '"/>
		<xsl:if test="$is_string">
			<xsl:apply-templates select="(following-sibling::text()|following-sibling::*)[1]" mode="value">
				<xsl:with-param name="is_string" select="$is_string"/>
			</xsl:apply-templates>
		</xsl:if>
	</xsl:template>
	<xsl:template match="r|f" mode="value">
		<xsl:param name="is_string" select="false()"/>
		<xsl:text>\n</xsl:text>
		<xsl:apply-templates select="(text()|*)[1]" mode="value">
			<xsl:with-param name="is_string" select="$is_string"/>
		</xsl:apply-templates>
		<xsl:apply-templates select="(following-sibling::text()|following-sibling::*)[1]" mode="value">
			<xsl:with-param name="is_string" select="$is_string"/>
		</xsl:apply-templates>
	</xsl:template>
	<xsl:template match="e" mode="value">
		<xsl:param name="is_string" select="false()"/>
		<xsl:text>\\</xsl:text>
		<xsl:value-of select="text()"/>
		<xsl:apply-templates select="(following-sibling::text()|following-sibling::*)[1]" mode="value">
			<xsl:with-param name="is_string" select="$is_string"/>
		</xsl:apply-templates>
	</xsl:template>
	<xsl:template match="text()" mode="value">
		<xsl:param name="is_string" select="false()"/>
		<xsl:copy/>
		<xsl:if test="$is_string and not(substring(.,string-length(.),1)='&quot;')">
			<xsl:apply-templates select="(following-sibling::text()|following-sibling::*)[1]" mode="value">
				<xsl:with-param name="is_string" select="$is_string"/>
			</xsl:apply-templates>
		</xsl:if>
	</xsl:template>
	<xsl:template match="text()[substring(normalize-space(.),1,1)='&quot;']" mode="value">
		<xsl:param name="is_string" select="false()"/>
		<xsl:copy/>
		<xsl:if test="$is_string = false() and (string-length(.)=1 or not(substring(.,string-length(.),1)='&quot;'))">
			<xsl:apply-templates select="(following-sibling::text()|following-sibling::*)[1]" mode="value">
				<xsl:with-param name="is_string" select="true()"/>
			</xsl:apply-templates>
		</xsl:if>
	</xsl:template>
	<xsl:template match="l/text()">
		<xsl:element name="v">
			<xsl:apply-templates mode="value" select="."/>
		</xsl:element>
	</xsl:template>
	<xsl:template match="l">
		<xsl:copy>
			<xsl:copy-of select="@*"/>
			<xsl:apply-templates select="*[not(self::c)]|text()[normalize-space(.)!='']"/>
		</xsl:copy>
	</xsl:template>
	<xsl:template match="o">
		<xsl:copy>
			<xsl:copy-of select="@*"/>
			<xsl:apply-templates select="a"/>
		</xsl:copy>
	</xsl:template>
	<xsl:template match="a">
		<xsl:variable name="following" select="(following-sibling::text()[normalize-space(.)!='']|following-sibling::*[not(self::f or self::r or self::c or self::s)])[1]"/>
		<xsl:copy>
			<xsl:element name="n">
				<xsl:apply-templates select="(text()|*)[1]" mode="value">
					<xsl:with-param name="is_string" select="true()"/>
				</xsl:apply-templates>
			</xsl:element>
			<xsl:choose>
				<xsl:when test="$following/self::o or $following/self::l">
					<xsl:apply-templates select="$following"/>
				</xsl:when>
				<xsl:otherwise>
					<xsl:element name="v">
						<xsl:apply-templates select="$following" mode="value"/>
					</xsl:element>
				</xsl:otherwise>
			</xsl:choose>
		</xsl:copy>
	</xsl:template>
</xsl:stylesheet>`));

	let xson = reformated_xson.transform(xover.xml.createDocument(`<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xson="http://panax.io/xson" xmlns="" version="1.0" id="PrettifyJSON">
	<xsl:variable name="validChars" select="'abcdefghijklmnñopqrstuvwxyzABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-_.'"/>
	<xsl:template match="/">
		<xsl:apply-templates mode="raw-to-xson"/>
	</xsl:template>
	<xsl:template match="*" mode="raw-to-xson">
		<xsl:apply-templates mode="raw-to-xson"/>
	</xsl:template>
	<xsl:template match="o|l" mode="raw-to-xson">
		<xsl:apply-templates mode="raw-to-xson"/>
	</xsl:template>
	<xsl:template match="l/v" mode="raw-to-xson">
		<xsl:element name="xson:item">
			<xsl:apply-templates mode="raw-to-xson"/>
		</xsl:element>
	</xsl:template>
	<xsl:template match="a" mode="raw-to-xson">
		<xsl:variable name="name">
			<xsl:if test="number(translate(substring(n,1,1),'&quot;',''))=translate(substring(n,1,1),'&quot;','')">@</xsl:if>
			<xsl:value-of select="translate(translate(n,'&quot;',''),translate(n,$validChars,' '),'@@@@@@@@@@@@@@@')"/>
		</xsl:variable>
		<xsl:element name="{translate($name,'@','_')}">
			<xsl:if test="contains($name,'@')">
				<xsl:attribute name="xson:originalName">
					<xsl:value-of select="translate(n,'&quot;','')"/>
				</xsl:attribute>
			</xsl:if>
			<xsl:if test="l">
				<xsl:attribute name="xsi:type">xson:array</xsl:attribute>
			</xsl:if>
			<xsl:apply-templates select="*" mode="raw-to-xson"/>
		</xsl:element>
	</xsl:template>
	<xsl:template match="text()" mode="raw-to-xson">
		<xsl:value-of select="normalize-space(.)"/>
	</xsl:template>
	<xsl:template match="text()[starts-with(normalize-space(.),'&quot;')]" mode="raw-to-xson">
		<xsl:value-of select="substring(normalize-space(.),2,string-length(normalize-space(.))-2)"/>
	</xsl:template>
	<xsl:template match="*[.='']" mode="raw-to-xson"/>
	<xsl:template match="text()[normalize-space(.)='null']" mode="raw-to-xson">
		<xsl:attribute name="xsi:nil">true</xsl:attribute>
	</xsl:template>
	<xsl:template match="n" mode="raw-to-xson"/>
	<xsl:template match="a[normalize-space(v)='true' or normalize-space(v)='false']/n" mode="raw-to-xson">
		<xsl:attribute name="xsi:type">boolean</xsl:attribute>
	</xsl:template>
	<xsl:template match="e" mode="raw-to-xson">
		<xsl:value-of select="@v"/>
	</xsl:template>
	<xsl:template match="a[number(v)=v]/n" mode="raw-to-xson">
		<xsl:attribute name="xsi:type">numeric</xsl:attribute>
	</xsl:template>
	<xsl:template match="a[starts-with(normalize-space(v),'&quot;')]/n" mode="raw-to-xson">
		<xsl:attribute name="xsi:type">string</xsl:attribute>
	</xsl:template>
	<xsl:template match="a[l]/n" mode="raw-to-xson">
		<xsl:attribute name="xsi:type">xson:array</xsl:attribute>
	</xsl:template>
	<xsl:template match="a[o]/n" mode="raw-to-xson">
		<xsl:attribute name="xsi:type">xson:object</xsl:attribute>
	</xsl:template>
	<xsl:template match="o[not(preceding-sibling::n)]" mode="raw-to-xson">
		<xsl:element name="xson:object">
			<xsl:apply-templates mode="raw-to-xson"/>
		</xsl:element>
	</xsl:template>
	<xsl:template match="l[not(preceding-sibling::n)]" mode="raw-to-xson">
		<xsl:element name="xson:array">
			<xsl:apply-templates mode="raw-to-xson"/>
		</xsl:element>
	</xsl:template>
</xsl:stylesheet>`));

	xson.normalizeNamespaces();
	return xson;
}

xover.xml.fromJSON = function (json, options = {}) {
	options = options || {};
	options = { nodeName: undefined, mode: ["attributes", "attr", "elements", "elem"], typed: ["nulls", "elements", "none"], ...options }
	let nodeName = options.nodeName;
	let mode = [options.mode].flat().shift().substring(0, 4);
	let typed = [options.typed].flat().shift().substring(0, 4);

	let target = this instanceof Node && this || window.document.implementation.createDocument('http://panax.io/xson', '', null);
	let node;
	try {
		node = (target.ownerDocument || target).createElementNS(nodeName ? null : "http://panax.io/xson", nodeName || json instanceof Array && "xson:array" || `xson:${typeof (json)}`);
		if (nodeName) {
			if (json instanceof Object) {
				if (!["attr"].includes(mode) || ['full'].includes(typed)/* && json instanceof Object || json instanceof Array*/ || json instanceof Array && !json.length) {
					node.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:type", `xson:${json instanceof Array ? "array" : "object"}`)
				}
			} else {
				if (mode == 'attr') {
					node = node.createAttribute(nodeName);
				}
			}
		}
	} catch (e) {
		if (e instanceof DOMException && (e.message || "").indexOf("'createElementNS'") != -1) {
			node = (target.ownerDocument || target).createElementNS("http://panax.io/xson", "xson:attr");
			node.setAttribute("name", nodeName, { silent: true })
		} else {
			throw (e)
		}
	}
	if (node instanceof Element && json instanceof Array) {
		let frag = xover.xml.createFragment()
		nodeName = !['full'].includes(typed) && json.every(item => item instanceof Object) && nodeName || null;
		for (let item of json) {
			let child = xover.xml.fromJSON.call(node, item, { ...options, nodeName: nodeName });
			frag.appendChild(child)
		}
		if (nodeName && frag.childElementCount && !(target instanceof Document)) {
			node = frag
			if (nodeName && frag.childElementCount == 1 && !frag.firstElementChild.hasAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "type")) {
				frag.firstElementChild.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:type", "xson:array")
			}
		} else {
			if ((node.getAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "type") || node.nodeName) != 'xson:array') {
				node.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:type", "xson:array")
			}
			node.appendChild(frag)
		}
	} else if (node instanceof Attr) {
		node.value = json
	} else if (node.namespaceURI == "http://panax.io/xson" && node.localName == 'attr') {
		node.appendChild(xover.xml.fromJSON.call(node, json, options))
	} else if (node instanceof Element && json && json.constructor && json.constructor === {}.constructor) {
		if (!Object.keys(json).length) {
			node.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:type", "xson:object")
		} else {
			for (let attr in json) {
				let child = xover.xml.fromJSON.call(node, json[attr], { ...options, nodeName: attr });
				if (child instanceof Attr) {
					node.setAttributeNode(child.cloneNode(true))
				} else if (mode == 'attr' && child instanceof Text) {
					node.setAttribute(attr, child, { silent: true })
				} else {
					node.appendChild(child)
				}
			}
		}
	} else if (json == null) {
		if (['elem', 'null'].includes(typed)) {
			node.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:nil", true)
		}
	} else {
		if (['elem'].includes(typed) || !['none', 'null'].includes(typed) && !['string'].includes(typeof (json))) node.setAttributeNS("http://www.w3.org/2001/XMLSchema-instance", "xsi:type", `xson:${typeof (json)}`)
		node.appendChild(new Text(typeof (json) == 'string' ? json.replace(/"/g, "&quot;") : json))
	}
	if (target instanceof Document) {
		target.appendChild(node);
	}
	return target instanceof Document ? target : node;
}

xover.xml.toJSON = function (xson) {
	let xson_to_json = xson.transform(xover.xml.createDocument(`<xsl:stylesheet version="1.0"
xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
xmlns:xson="http://panax.io/xson"
xmlns=""
>
  <xsl:template name="escape-quote">
    <xsl:param name="string" />
    <xsl:choose>
      <xsl:when test="contains($string, '&quot;')">
        <xsl:value-of select="substring-before($string, '&quot;')" />
        <xsl:text>\\"</xsl:text>
        <xsl:call-template name="escape-quote">
          <xsl:with-param name="string"
                          select="substring-after($string, '&quot;')" />
        </xsl:call-template>
      </xsl:when>
      <xsl:otherwise>
        <xsl:value-of select="$string" />
      </xsl:otherwise>
    </xsl:choose>
  </xsl:template>

  <xsl:template match="/">
    <result>
      <xsl:apply-templates mode="toJSON"/>
    </result>
  </xsl:template>

  <xsl:template mode="toJSON" match="*/text()">
    <xsl:value-of select="."/>
  </xsl:template>

  <xsl:template mode="toJSON" match="*[contains(text(),'&quot;')]/text()">
    <xsl:call-template name="escape-quote">
      <xsl:with-param name="string">
        <xsl:value-of select="."/>
      </xsl:with-param>
    </xsl:call-template>
  </xsl:template>

  <xsl:template mode="toJSON" match="*[number(text())=text()]/text()">
    <xsl:value-of select="."/>
  </xsl:template>

  <xsl:template mode="toJSON" match="*[@xsi:type='xson:raw' or starts-with(text(),'{')]/text()">
    <xsl:value-of select="."/>
  </xsl:template>

  <xsl:template mode="toJSON" match="*">
    <xsl:if test="position()&gt;1">
      <xsl:text>,</xsl:text>
    </xsl:if>
    <xsl:apply-templates mode="toJSON.name" select="self::*"/>
    <xsl:apply-templates mode="toJSON"/>
  </xsl:template>

  <xsl:template mode="toJSON" match="*[not(*)][not(text())]">
    <xsl:if test="position()&gt;1">
      <xsl:text>,</xsl:text>
    </xsl:if>
    <xsl:apply-templates mode="toJSON.name" select="self::*"/>
    <xsl:text>null</xsl:text>
  </xsl:template>

  <xsl:template mode="toJSON" match="*[contains(@xsi:type,'string')]|*[string(@xsi:type)=''][number(text())!=text()]">
    <xsl:if test="position()&gt;1">
      <xsl:text>,</xsl:text>
    </xsl:if>
    <xsl:apply-templates mode="toJSON.name" select="self::*"/>
    <xsl:text>"</xsl:text>
    <xsl:apply-templates mode="toJSON"/>
    <xsl:text>"</xsl:text>
  </xsl:template>

  <xsl:template mode="toJSON" match="xson:array|*[@xsi:type='xson:array']">
    <xsl:if test="position()&gt;1">
      <xsl:text>,</xsl:text>
    </xsl:if>
    <xsl:apply-templates mode="toJSON.name" select="self::*"/>
    <xsl:text>[</xsl:text>
    <xsl:apply-templates mode="toJSON"/>
    <xsl:text>]</xsl:text>
  </xsl:template>

  <xsl:template mode="toJSON" match="xson:object|*[@xsi:type='xson:object']|*[not(xson:*)][string(@xsi:type)=''][*]">
    <xsl:if test="position()&gt;1">
      <xsl:text>,</xsl:text>
    </xsl:if>
    <xsl:apply-templates mode="toJSON.name" select="self::*"/>
    <xsl:text>{</xsl:text>
    <xsl:apply-templates mode="toJSON"/>
    <xsl:text>}</xsl:text>
  </xsl:template>

  <xsl:template mode="toJSON" match="xson:item">
    <xsl:if test="position()&gt;1">
      <xsl:text>,</xsl:text>
    </xsl:if>
    <xsl:apply-templates mode="toJSON.name" select="self::*"/>
    <xsl:apply-templates mode="toJSON"/>
  </xsl:template>

  <xsl:template mode="toJSON.name" match="*">
    <xsl:text>"</xsl:text>
    <xsl:value-of select="local-name()"/>
    <xsl:text>":</xsl:text>
  </xsl:template>

  <xsl:template mode="toJSON.name" match="*[@xson:originalName]">
    <xsl:text>"</xsl:text>
    <xsl:value-of select="@xson:originalName"/>
    <xsl:text>":</xsl:text>
  </xsl:template>

  <xsl:template mode="toJSON.name" match="text()|xson:*">
  </xsl:template>
</xsl:stylesheet>`));
	let content = xson_to_json.firstElementChild && xson_to_json.firstElementChild.textContent;
	let json = JSON.parse(content.replace(/\n/g, '\\n'));
	return json
}

xover.json.merge = function (...args) {
	let result = args.shift() || {};
	for (let object of args) {
		if (object && object.constructor == {}.constructor) {
			for (let key in object) {
				if (object[key] && object[key].constructor == {}.constructor) {
					result[key] = xover.json.merge(result[key], object[key]);
				} else {
					result[key] = object[key];
				}
			}
		}
	}
	return result;
}

xover.json.combine = function (...args) { /*experimental*/
	let result = this !== xover.json ? this : {};
	for (let item of args) {
		if (Array.isArray(item) && item.length && item.every(subitem => Array.isArray(subitem) && subitem.length == 2)) { //if it's an array of entries
			item = xover.json.combine(...item)
		}
		if (Array.isArray(item) && item.length == 2) {
			item = Object.fromEntries([item])
		}
		if (item && item.constructor !== [].constructor) {
			for (let prop in item) {
				let value = item[prop];
				if (value === undefined) {
					delete result[prop];
					continue;
				}
				if (
					result[prop] && result[prop].constructor === {}.constructor
					&& value && value.constructor === {}.constructor
				) {
					xover.json.combine.call(result[prop], value);
				} else if (result[prop] !== null && value !== null && typeof (result[prop]) == 'object' && !(result[prop] instanceof Node) && typeof (value) == 'object') {
					for (let [key, value] of item[prop].entries ? item[prop].entries() : Object.entries(item[prop])) {
						if (value === undefined) {
							if (typeof (result[prop].delete) == 'function') {
								result[prop].delete(key);
							} else {
								delete result[prop][key];
							}
							continue;
						}
                        /*if (typeof (result[prop].append) == 'function' && typeof (item[prop].append) !== 'function') {
                            result[prop].append(key, value)
                        } else */if (typeof (result[prop].set) == 'function') {
							result[prop].set(key, value)
						} else if (typeof (result[prop].add) == 'function') {
							result[prop].add(value)
						} else if (typeof (item[prop].get) == 'function') {
							result[prop][key] = item[prop].get(key)
						} else if (result[prop].constructor === [].constructor) {
							result[prop].push(item[prop][key])
						} else {
							result[prop][key] = item[prop][key]
						}
					}
				} else if (result[prop] && item[prop] && typeof (item[prop]) != 'string' && typeof (item[prop].concat) != 'undefined') {
					result[prop] = result[prop].concat(item[prop]);
				} else if (item[prop] && item[prop].constructor == {}.constructor) {
					if (result.hasOwnProperty(prop)) {
						xover.json.combine.call(result[prop] || {}, item[prop])
					} else {
						result[prop] = item[prop];
					}
				} else {
					result[prop] = value
				}
			}
		}
	}
	return result;
}

xover.json.evaluate = function (value, key) {
	let regex = instanceOf.call(this, RegExp) ? this : null;
	let self = this;
	let result;
	if (value == null) {
		result = value
	} else if ([].constructor === value.constructor) {
		result = [];
		for (let item of value) {
			result.push(xover.json.evaluate.call(this, item, key))
		}
	} else if ({}.constructor === value.constructor) {
		result = {}
		const context_key = key;
		for (let key in value) {
			result[xover.json.evaluate.call(this, key, context_key)] = xover.json.evaluate.call(this, value[key], context_key);
		}
	} else if (typeof (value) == 'string') {
		if (regex && regex.test(key)) {
			value = key.replace(regex, value)
		}
		if (!regex && self !== xover.json && value.match(/{\$\w+:/)) {
			value = eval(`with(self) (\`${value.replace(/\{\$(\w+):(.*)\}/, '${$1.$2}')}\`)`)
		}
		if (!regex && value.indexOf('${') !== -1) {
			//if (!regex) {
			xover.context = self;
			value = (function () {
				try {
					return eval.apply(this, arguments)
				} catch (e) {
					return Promise.reject(e)
				}
			}(
				value.indexOf('${') === 0 && value.lastIndexOf('${') === 0 && value.slice(-1) === '}'
					? `let self = xover.context; with(self) {(${value.slice(2, -1)})}`
					: `let self = xover.context; with(self) {\`${value}\`}`
			))
			//} else {
			//    value = value.indexOf('${') == 0 && eval(`(${value.replace(/^\$\{(.*)\}$/, '$1')})`) || eval("`" + value + "`"); /* if value starts with ${ then it will evaluate in sucha a way that it might return an object, otherwise it will evaluate and return a string */
			//}
		} else if (value.indexOf('{$') == 0 && value.slice(-1) === '}') {
			value = eval(`with(self) (${value.replace(/^\{\$(.*)\}$/, '$1')})`)
		}
		result = value;
	} else {
		result = value;
	}
	return result;
}

xover.json.parse = function (...args) { /*experimental*/
	let result = (args[0] || {})
	for (let object of args) {
		if (object && typeof (object) == 'object') {
			for (let prop in object) {
				if (object[prop] && typeof (object[prop]) == 'object' && (object[prop].constructor == {}.constructor || object[prop] instanceof Array)) {
					result[prop] = xover.json.parse(result[prop] || {}, object[prop]);
				} else if (object[prop] && typeof (object[prop].entries) == 'function') {
					result[prop] = Object.fromEntries(object[prop].entries());
				} else {
					let new_value = object[prop];
					result[prop] = (new_value !== undefined ? new_value : result[prop])
				}
			}
		}
	}
	return result;
}

xover.json.difference = function () {
	let response = { ...arguments[0] }
	for (let a = 1; a < arguments.length; a++) {
		let object = arguments[a]
		if (object && object.constructor == {}.constructor) {
			for (let key in object) {
				if (response[key] == object[key]) {
					delete response[key];
				}
			}
		}
	}
	return response;
}

xover.json.toAttributes = function (json) {
	json = Object.entries(json).reduce((filtered, [key, value]) => { if (typeof (value) === 'string') { filtered[key] = value; } return filtered; }, {})
	let attribs = new URLSearchParams(json);
	//let dummy = document.createElement("p");
	//[...attribs.entries()].forEach(([attr, value]) => dummy.setAttribute(attr, value));
	//return dummy.outerHTML.replace(/^<p\s|><\/p>$/g, '') //TODO: Evaluate what approach is better
	return [...attribs.entries()].reduce((params, entry) => { params.push(`${entry[0]}=${JSON.stringify(entry[1])}`); return params }, []).join(" ")
}

xover.json.fromAttributes = function (attributes) {
	return JSON.parse('{' + (attributes.match(/([:\w]+)=(["'])([^\2]*?)\2/ig) || []).join(", ").replace(/([:\w]+)=(["'])([^\2]*?)\2/ig, '"$1":$2$3$2') + '}')
}

//xover.json.fromAttributes = function (attributes) { //Version with createNode, witch is slower.
//    let json = {}
//    let node = xover.xml.createNode(`<node ${attributes} />`);
//    [...node.attributes].map(attr => json[attr.nodeName] = attr.nodeValue);
//    return json
//}

//function getXPath(node) {
//    if (!node || node.nodeType === Node.DOCUMENT_NODE) {
//        return '';
//    }

//    switch (node.nodeType) {
//        case Node.ELEMENT_NODE: {
//            const index = [...node.parentNode.children].filter(n => n.localName === node.localName).indexOf(node) + 1;
//            const tagName = node.localName;
//            return `${getXPath(node.parentNode)}/${tagName}[${index}]`;
//        }
//        case Node.ATTRIBUTE_NODE: {
//            return `${getXPath(node.ownerElement)}/@${node.nodeName}`;
//        }
//        case Node.TEXT_NODE: {
//            const index = [...node.parentNode.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).indexOf(node) + 1;
//            return `${getXPath(node.parentNode)}/text()[${index}]`;
//        }
//        case Node.COMMENT_NODE: {
//            const index = [...node.parentNode.childNodes].filter(n => n.nodeType === Node.COMMENT_NODE).indexOf(node) + 1;
//            return `${getXPath(node.parentNode)}/comment()[${index}]`;
//        }
//        default:
//            return '';
//    }
//}
xover.xml.getXpath = function (node) {//TODO: Refactor using code above to consider several cases and positions
	let xpath = '';
	xpath = (node.firstElementChild || node).nodeName;
	if (node.parentElement) {
		xpath = xover.xml.getXpath(node.parentElement) + '/' + xpath;
	}
	return xpath;
}

xover.data.search = function (xpath, dataset) {
	let ref;
	dataset = (dataset || xover.stores.active || xover.Store().document)
	if (typeof (xpath) == "string") {
		ref = dataset.selectSingleNode(xpath)
	}
	return ref;
}

xover.data.find = function (ref, dataset) {
	dataset = (dataset || xover.stores.active || xover.Store())
	if (typeof (ref) == "string") {
		ref = dataset.selectSingleNode('//*[@xo:id="' + ref + '" ]')
	}
	if (!ref) return;
	let exists = false;
	let return_value;
	if (dataset.contains(ref) || ref.nodeType == 2 && dataset.contains(ref.selectSingleNode('..'))) {
		return ref;
	}
	if (ref.nodeType == 2) {
		return dataset.selectSingleNode('//*[@xo:id="' + (ref.ownerElement || document.createElement('p')).getAttributeNS("http://panax.io/xover", "id") + '"]/@' + ref.name);
	} else {
		return (dataset.selectSingleNode('//*[@xo:id="' + (ref.documentElement || ref || document.createElement('p')).getAttributeNS("http://panax.io/xover", "id") + '"]') || xover.stores.active.selectSingleNode(xover.xml.getXpath(ref)));
	}
}

xover.data.deepFind = function (ref) {
	let target = xover.stores.active.find(ref);
	if (target) {
		return target;
	}
	//xover.stores.filter((nombre, document) => document.selectSingleNode(`//*[@xo:id="${typeof (ref) == 'string' ? ref : ref.getAttributeNS("http://panax.io/xover", "id")}"]`))
	for (let xDocument in xover.stores) {
		target = xover.stores[xDocument].find(ref);
		if (target) {
			return target;
		}
	}
	return target;
}

xover.dom.allowDrop = function (ev) {
	ev.preventDefault();
}

xover.dom.drag = function (ev) {
	ev.dataTransfer.setData("text", ev.target.id);
}

xover.dom.drop = function (ev) {
	ev.preventDefault();
	let data = ev.dataTransfer.getData("text");
	ev.target.appendChild(document.getElementById(data));
}

xover.storage.clearCache = function (document_name) {
	if (typeof (Storage) !== "undefined") {
		localStorage.clear();
	} else {
		console.error('Storage is not supported by your browser');
	}
}

xover.storage.setKey = function (key, value) {
	if (typeof (Storage) !== "undefined") {
		let session_id = (xover.session.network_id && `${xover.session.network_id}/` || `${location.hostname}${location.pathname.replace(/[^/]+$/, "")}`);
		if (!key) return;
		key = `${session_id}${key}`;
		if (value === undefined) {
			localStorage.removeItem(key);
		} else if (value instanceof Attr) {
			localStorage.setItem(key, JSON.stringify({ attribute: value.name, value: value.value, target: (value.selectSingleNode("../@xo:id") || {}).value, parent: (value.selectSingleNode("../../@xo:id") || {}).value, preceding_sibling: (value.selectSingleNode("../preceding-sibling::*/@xo:id") || {}).value }));
		} else if ((value instanceof Node || value instanceof xover.Store) && value.toString) {
			localStorage.setItem(key, JSON.stringify(value.toString()));
		} else if (value instanceof Node && value.outerHTML) {
			localStorage.setItem(key, JSON.stringify(value.outerHTML));
		} else {
			localStorage.setItem(key, JSON.stringify(value));
		}
	} else {
		console.error('Storage is not supported by your browser')
	}
}

xover.storage.getKey = function (key) {
	//if (!eval(xover.storage.enabled) && key != 'xover.storage.enabled') return;
	if (typeof (Storage) !== "undefined") {
		let session_id = (xover.session.network_id && `${xover.session.network_id}/` || `${location.hostname}${location.pathname.replace(/[^/]+$/, "")}`);
		let document = JSON.parse(localStorage.getItem(`${session_id}${key}`));
		if (document) {
			return document;
		}
	} else {
		console.error('Storage is not supported by your browser')
	}
}

xover.network = {}
Object.defineProperty(xover.network, 'broadcast', {
	value: function (package) {
		if (window.event?.srcEvent instanceof StorageEvent) return;
		let json_rpc, json_rpc_params;
		if (package instanceof Attr) {
			json_rpc_params = { attribute: package.name, namespace: package.namespaceURI, value: package.value, target: package.parentNode.getAttribute("xo:id"), "store": (package.ownerDocument.store || {}).tag };
			json_rpc = xover.network.createCall("set", json_rpc_params)
		} else if ((package instanceof Node || package instanceof xover.Store) && package.toString) {
			if (package.parentElement) {
				json_rpc_params = { value: package.toString(), namespace: package.namespaceURI, target: (package.parentNode.selectSingleNode("@xo:id") || {}).value, parent: (package.selectSingleNode("../@xo:id") || {}).value, preceding_sibling: (package.previousElementSibling || document.createElement("p")).getAttribute("xo:id"), "store": (package.ownerDocument.store || {}).tag };
				json_rpc = xover.network.createCall("set", json_rpc_params)
			} else {
				json_rpc = xover.network.createCall("remove", { "target": package.getAttribute("xo:id"), "store": (package.ownerDocument.store || {}).tag })
			}
		} else if (package.constructor === {}.constructor && package.hasOwnProperty("jsonrpc")) {
			json_rpc = package
		} else {
			json_rpc = xover.network.createCall("apply", package)
		}
		xover.storage.setKey("rpc:json", json_rpc);
		xover.storage.setKey("rpc:json", undefined);
	},
	writable: false, enumerable: false, configurable: false
});


xover.network.channel = new BroadcastChannel(`panax-session-sync:${location.origin}`);

window.addEventListener('beforeunload', () => {
	xover.network.channel.close();
});

/* Usage example. Check for 
xover.network.channel.onmessage = (event) => {
		const status = event.data;
		console.log("Status received:", status);
		if (status == 'authorized') {
				xover.session.status = status;
		}
};*/

Object.defineProperty(xover.network, 'connect', {
	value: function (input) {
		xover.session.network_id = (input || xover.session.network_id || xover.cryptography.generateUUID());
		return xover.session.network_id;
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.network, 'createCall', {
	value: function (method, params) {
		return { "jsonrpc": "2.0", "method": method, "params": params, "id": xover.cryptography.generateUUID() }
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.network, 'createResponse', {
	value: function (id, response, error_code = 500) {
		if (error_code) {
			return { "jsonrpc": "2.0", "error": { "code": error_code, "message": response }, "id": id }
		} else {
			return { "jsonrpc": "2.0", "result": response, "id": xover.cryptography.generateUUID() }
		}
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.network, 'id', {
	get: function () {
		return xover.session.network_id;
	}
});

Object.defineProperty(xover.network, 'disconnect', {
	value: function () {
		xover.session.network_id = undefined;
		return xover.session.network_id;
	},
	writable: false, enumerable: false, configurable: false
});

Object.defineProperty(xover.network, 'listener', {
	value: function (event) {
		if (!event) { event = window.event; }
		if (event.newValue === null) return;
		let session_id = (xover.session.network_id && `${xover.session.network_id}/` || `${location.hostname}${location.pathname.replace(/[^/]+$/, "")}`);
		if (event.key.match(new RegExp(`^${session_id}`, 'i'))) {
			let key = event.key.replace(new RegExp(`^${session_id}`, 'i'), '');
			let new_value = JSON.parse(event.newValue);
			if (["network_id"].includes(key)) return;
			if (key === "rpc:json") {
				if (new_value.method) {
					let store = new_value.params.store;
					let target_id = new_value.params.target;
					let action = new_value.method;
					let ref_node;
					switch (action) {
						case 'remove':
							ref_node = xover.stores[store].find(target_id);
							ref_node && ref_node.remove();
							break;
						case 'insert':
							ref_node = xover.stores[store].find(target_id);
							ref_node && ref_node.insertAfter(xover.xml.createNode(target_node.value), target_node.find(new_value.find(new_value.params.preceding_sibling)));
							break;
						case 'set':
							let attribute = new_value.params.attribute;
							let namespace = new_value.params.namespace;
							if (new_value.params.attribute) {
								ref_node = xover.stores[store].find(target_id);
								ref_node && ref_node.setAttributeNS(namespace, attribute, new_value.params.value);
							} else {
								let new_node = xover.xml.createNode(new_value.params.value);
								ref_node = xover.stores[store].find(new_value.params.preceding_sibling);
								if (ref_node) {
									ref_node.appendAfter(new_node)
									break;
								}
								ref_node = xover.stores[store].find(new_value.params.parent);
								if (ref_node) {
									ref_node.appendChild(new_node)
									break;
								}
								if (!ref_node) {

								}
							}
							break;
						default:
							console.error("No se pudo sincronizar la solicitud")
					}
					if (!ref_node) {
						xover.network.broadcast(xover.network.createResponse(new_value.id, "No se pudo completar el proceso"));
					}
				} else {
					window.dispatchEvent(new xover.listener.Event('rpcResponse', new_value));
				}
			} else {
				xover.session[key] = new_value;
			}
		}
	},
	writable: false, enumerable: false, configurable: false
});

if (window.addEventListener) {
	window.addEventListener("storage", xover.network.listener, false);
} else {
	window.attachEvent("onstorage", xover.network.listener);
};

//xover.listener.on('beforeRemoveHTMLElement', function ({ target }) {
//    let xo_store = target.getAttribute("xo-source");
//    if (xo_store) {
//        delete xover.stores[xo_store];
//    } else {
//        if (target.classList && target.classList.contains("loading") || ["alert", "alertdialog"].includes(String(target.role).toLowerCase())) {
//            let store = target.store;
//            if (store && (store.state.submitting || store.state.busy)) {
//                event.preventDefault();
//                [store.stylesheets['loading.xslt']].removeAll();
//            };
//        }
//    }
//})

//xover.listener.on('remove', function ({ target }) { //Se quita para que no borre stores accidentalmente (si se borra el nodo raíz). Si la intención es borrar el store o el nodo, mejor realizar un element.scope.remove()
//    let scope = target.scope; 
//    if (scope instanceof Element) {
//        scope && scope.remove();
//    }
//})

xover.listener.on('dialog::iframe', function () {
	let iframe = this;
	let style = iframe.contentDocument.querySelector("style");
	if (style && !iframe.style.minWidth && (iframe.contentDocument.title || '').match(/IIS|Detailed Error/)) {
		iframe.contentDocument.firstElementChild.classList.add("dialog")
		style.after(document.createElement("style").set("type", "text/css").set(document.createTextNode(`.content-container:has(fieldset ul), .content-container:has(fieldset p a) {display: none;}`)))
		iframe.style.minWidth = '80vw'
		iframe.style.height = (iframe.contentDocument.firstElementChild.offsetHeight + 0) + 'px';
		iframe.style.width = (iframe.contentDocument.firstElementChild.scrollWidth + 100) + 'px';
		iframe.style.maxWidth = `100%`
	}
})

xover.socket = {};
xover.socket.connect = function (url, listeners = {}, socket_handler = window.io, config = { transports: ['websocket'] }) {
	try {
		if (!socket_handler) return Promise.reject('No handler available');
		config.query = {
			...(config.query || {}),
			source: `${location.hostname}${location.pathname}`.replace(/\/$/, '')
		}
		const socket_io = socket_handler(url, config);
		socket_io.on('connect_error', (err) => {
			console.error(`Socket connection error: ${err.message}`);
			socket_io.disconnect(); // Disconnect on error
		});

		socket_io.on('disconnect', (reason) => {
			console.warn(`Socket disconnected: ${reason}`);
		});

		for (let [listener, handler] of Object.entries(listeners)) {
			socket_io.on(listener, async function (...args) {//let data = event.data || "[]"; let args2 = JSON.parse(`[` + data.split("[")[1]); let [, file_name] = args;
				if (!handler) {
					return
				} else if (existsFunction(handler)) {
					let fn = eval(handler);
					response = await fn.apply(this, args);
				} else if (handler[0] == '#') {
					let source = xover.sources[handler];
					await source.ready;
					source.documentElement.append(xover.xml.createNode(`<item/ >`).textContent = args.join())
				} else if (handler.indexOf("event:") == 0) {
					window.document.dispatch.apply(document, [handler.split(":").pop(), ...args])
				} else {
					window.document.dispatch.apply(document, [handler, ...args])
				}
			})
		}
	} catch (e) {
		console.error(`Socket connection failed: ${e.message}`);
		return Promise.reject(e);
	}
}

xover.listener.on('databaseChange', async function (changes) {
	if (!(xover.session.debug || top.document.querySelector(`meta[name="debug"][content="true"]`) || top.document.querySelector(`meta[name="debug"][content="${location.origin + location.basepath}"]`))) return;
	let formatObjectName = function (object_name) {
		return (object_name || '').replace(/\[|\]|"/g, '').toLowerCase();
	}
	let objects_changed = changes.root.map(item => formatObjectName(item.SchemaName + '.' + item.ObjectName))
	for (let [key, document] of Object.entries(xover.stores)) {
		let source = document.source;
		let qri = xover.QUERI(source.href);
		if (objects_changed.includes(formatObjectName(qri.predicate.get("FROM")))) {
			xover.stores[key].fetch()
		}
	}
})

xover.listener.on('hotreload', async function (file_path) {
	if (!(xover.session.debug || top.document.querySelector(`meta[name="debug"][content="true"],meta[name="debug"][content="${location.origin + location.basepath}"],meta[name="debug"][content="${location.origin.replace(new RegExp(`^${location.protocol}//`), '') + location.basepath}"]`))) return;
	file_path = `${file_path || ''}`.replace(/\\/g, '/')
	if (file_path && !/^(\/|\.{1,2}\/|[a-z][a-z0-9+.-]*:)/i.test(file_path)) {
		file_path = '/' + file_path
	}
	let document = this instanceof Document && this || this.ownerDocument || window.document;
	const file = new xover.URL(file_path);
	if (/\/xover\/xo\.js$/i.test(file.pathname || '')) {
		return location.reload();
	}
	let pending_requests = new Set(xover.requests.suspended);
	let resumed_requests = [...pending_requests].filter(request => {
		if (request.state !== "suspended" || typeof (request.resume) !== "function") return false;
		let request_url = request.url;
		if (!request_url) return false;
		let request_path = typeof request_url.pathname === 'string' ? request_url.pathname.toLowerCase() : '';
		let file_path = typeof file.pathname === 'string' ? file.pathname.toLowerCase() : '';
		let request_resource = typeof request_url.resource === 'string' ? request_url.resource.toLowerCase() : '';
		let file_resource = typeof file.resource === 'string' ? file.resource.toLowerCase() : '';
		return request_path === file_path || file_resource && request_resource === file_resource;
	});
	resumed_requests.forEach(request => request.resume());
	for (let el of [...document.querySelectorAll("[role=alertdialog],dialog")]) {
		let stylesheet = el.getAttribute("xo-stylesheet");
		if (stylesheet && new xover.URL(stylesheet).pathname == file.pathname) continue;
		for (let fn of ["close", "hide"]) {
			if (typeof (el[fn]) === 'function') {
				el[fn]();
				continue;
			}
		}
		el.remove();
	}
	const file_name = file.resource;

	let current_url = new xover.URL(location);
	let not_found = !resumed_requests.length;
	if (current_url.pathname == file.pathname) {
		return location.reload(true);
		not_found = false;
	}
	let urls = [...window.document.selectNodes(`//html:link/@href|//@src`), ...[...this.querySelectorAll(`iframe`)].map(el => el.contentDocument && typeof (el.contentDocument.select) === 'function' && el.contentDocument.selectNodes(`//html:link/@href|//@src`)).flat()];
	for (let src of urls.filter(script => script && new xover.URL(script.value).pathname == file.pathname)) {
		let old_script = src.parentNode;
		let new_script = document.createElement(old_script.localName); /*script.cloneNode(); won't work properly*/
		[...old_script.attributes].map(attr => new_script.setAttributeNode(attr.cloneNode(true)));
		new_script[src.name] += `#${Date.now()}`
		old_script.parentNode.replaceChild(new_script, old_script);
		not_found = false;
	}
	if (file_name) {
		for (let [key, store] of [...Object.entries(xover.stores), ...Object.entries({ ...xover.sources }).filter(([key]) => customElements.get(key))]) {
			let source = store && store.source;
			if ((source?.resource || '').toLowerCase() == file_name.toLowerCase()) {
				store.fetch();
				not_found = false
			}
		}
		if (file_name in xover.sources) {
			for (const [key, source] of [...xover.sources.entries()].filter(([key, document]) => (document.resource || '').toLowerCase() === file_name.toLowerCase())) {
				let related_documents = [...xover.sources.values()].filter(document => document.relatedDocuments.flat().find(item => item == source));
				for (let related_document of related_documents) {
					related_document.clear()
				}
				try {
					await source.reload();
					for (const [behavior_name, behavior_source] of xover.behaviors || []) {
						if (source !== behavior_source) continue;
						const selector = `[is~="${CSS.escape(behavior_name)}"]`;

						for (const node of document.querySelectorAll(selector)) {
							node.__xover_behaviors?.[behavior_name]?.disconnect?.();
							delete node.__xover_behaviors?.[behavior_name];

							xover.dom.combine(node, source);
						}

						not_found = false;
					}
				} catch (e) {
					console.error(e)
				}
				let sections = xover.site.sections.filter(section => section.stylesheet === source || related_documents.includes(section.stylesheet));
				for (let section of sections) {
					if (sections.find(current => current.contains(section.parentNode))) continue;
					section.render()
				}
				not_found = !source.firstElementChild;
			}
		}
	}
	//for (let document of [...Object.values(xover.sources), ...xover.site.stylesheets, ...xover.site.sections].filter(document => (document.relatedDocuments || []).concat(document).flat().find(item => item.resource == file_name)).distinct()) {
	//    document.reload();/*.then(() => {
	//        xover.site.sections.filter(section => section.source.document == document || section.stylesheet == document).forEach(section => section.render());
	//    })*/
	//    not_found = false;
	//}
	if (not_found) {
		let file_parts = file.pathname.split(/\.|\//g);
		let extension = file_parts.pop();
		let file_name = file_parts.pop();
        /*if (extension.indexOf("xsl") == 0) {
            xover.site.stylesheets.reload()
        } else */if (!current_url.resource && ["index", "default", "manifest"].includes(file_name) || ["manifest"].includes(extension)) {
			location.reload(true);
		}
	}
})

xover.listener.on(['append::dialog[open]'], function () {
	// fixes browser's behavior that won't show backdrop unless it is closed and reopened again
	this.close()
	this.showModal()
})

xover.listener.on('importFailure?url.resource=~.xslt', function ({ response = {}, request = {} }) {
	let document = response.document;
	let source = request
	if (document instanceof Document) {
		let details = document.querySelector("#details-right");
		let ref = details && details.selectFirst("//tr/th[.='Physical Path']");
		if (details && ref) {
			details.setAttribute("id", "details");
			new NodeSet(document.querySelector("#details-left")).remove();
			ref.innerText = 'Source file';
			ref.nextElementSibling.innerHTML = `&nbsp;&nbsp;&nbsp;${request}`;
		}
	}
})

xover.listener.click = {}

xover.listener.keypress = function (e = {}) {
	xover.listener.keypress.ctrlKey = e.ctrlKey;
	xover.listener.keypress.shiftKey = e.shiftKey;
	xover.listener.keypress.altKey = e.altKey;
	xover.listener.keypress.tabKey = (e.keyCode == 9);
	xover.listener.keypress.escKey = (e.keyCode == 27);
	if (xover.debug["xover.listener.keypress"]) {
		console.log(String.fromCharCode(e.keyCode) + " --> " + e.keyCode)
	}
	if (event.keyCode == xover.listener.keypress.last_key) {
		++xover.listener.keypress.streak_count;
	} else {
		xover.listener.keypress.last_key = event.keyCode;
		xover.listener.keypress.streak_count = 1;
	}
}

xover.listener.keypress.last_key = undefined;
xover.listener.keypress.streak_count = 0;

document.addEventListener('keydown', xover.listener.keypress)
document.addEventListener('keyup', xover.listener.keypress)

document.onkeyup = function (e) {
	if (e.key == 'Escape') {
		[...document.querySelectorAll('dialog:not([open])')].removeAll()
	}
};

// TODO: Modificar listeners para que funcion con el método de XOVER
xover.dom.beforeunload = function (e) {
	/*Might cause the state to be deleted --> */ //history.replaceState({ ...history.state }, {}, location.pathname + location.search + (location.hash || ''));
	////history.replaceState(history.state || {}, {}, (window.top || window).location.hash || '/');
	//event.returnValue = `Are you sure you want to leave?`;

	//console.log("checking if we should display confirmation dialog");
	//let shouldCancel = false;
	//if (shouldCancel) {
	//    console.log("displaying confirmation dialog");
	//    e.preventDefault();
	//    e.returnValue = false;
	//}
};

var eventName = xover.browser.isIOS() ? "pagehide" : "beforeunload";

window.addEventListener(eventName, xover.dom.beforeunload);
xover.listener.on(`print`, function () {
	if (event.defaultPrevented) return;
	window.print()
})
xover.listener.on('fetch::xo:message[.!=""]', function ({ target, attribute: key }) {
	xover.delay(100).then(() => this.render())
});

//xover.listener.on('fetch::~.xslt', function ({ tag }) {
//	document.querySelectorAll(`[xo-stylesheet='${tag.replace(/^#/, '')}']`).forEach(section => section.render())
//});

xover.listener.on('xover.Source:fetch', async function ({ settings = {} }) {
	let progress = await settings.progress;
	progress && progress.remove();
})

xover.listener.on('change::#site:scrollRestoration', function ({ value }) {
	history.scrollRestoration = value;
})

//xover.listener.on('change::@state:*', async function ({ target, attribute: key }) {
//    if (event.defaultPrevented || !(target && target.parentNode)) return;
//    let stylesheets = target.parentNode.stylesheets
//    if (!stylesheets) return;
//    let documents = stylesheets.getDocuments();
//    documents = await Promise.all(documents.map(document => document.documentElement || document.fetch())).then(document => document);
//    documents.filter(stylesheet => stylesheet && stylesheet.selectSingleNode(`//xsl:stylesheet/xsl:param[starts-with(@name,'state:${key}')]`)).forEach(stylesheet => stylesheet.store.render());
//});

xover.listener.on('change::@xo-source', function ({ element, value, old }) {
	if (xover.stores[value] == xover.stores[old]) return
	element.render()
});

//xover.listener.on('change::@state:busy', function ({ target, value }) {
//    if (event.defaultPrevented) return;
//    let store = target.store;
//    if (store instanceof xover.Store && store.isActive) {
//        if (value && JSON.parse(value)) {
//            //targetDocument = ((document.activeElement || {}).contentDocument || document);
//            //xover.sources["loading.xslt"].render({ target: , action: "append" });
//            let last_stylesheet = store.stylesheets.pop();
//            let document = store.document;
//            document.render(document.createProcessingInstruction('xml-stylesheet', { type: 'text/xsl', href: "loading.xslt", target: last_stylesheet && last_stylesheet.target || 'body', action: "append" }));
//        } else {
//            let attrib = target.getAttributeNode("state:busy");
//            attrib && attrib.remove();
//        }
//    }
//});

//xover.listener.on('remove::@state:busy', function ({ target, value }) {
//    let store = target.store;
//    if (store instanceof xover.Store && store.isActive) {
//        [...document.querySelectorAll(`[xo-source="${store.tag}"][xo-stylesheet='loading.xslt']`)].removeAll();
//    }
//});

//xover.listener.on("focusout", function (event) {
//    if (event.defaultPrevented) return;
//    xover.dom.lastBluredElement = event.target;

//    //if (((arguments || {}).callee || {}).caller === xover.dom.clear) {
//    //    xover.dom.activeElement = event.target;
//    //} else {
//    xover.dom.bluredElement = event.target;
//    if (xover.debug["focusout"]) {
//        console.log(event.target);
//    }
//    //}
//})

Object.defineProperty(xover.listener, 'contentEdited', {
	value: function (event) {
		let elem = event.srcElement;
		let scope = elem && elem.scope || null
		if (scope instanceof Attr || scope instanceof Text) {
			if (elem.isContentEditable) {
				scope.set(elem.textContent, false)
			} else {
				scope.set(elem.value, false)
			}
		}
	}, writable: true, enumerable: false, configurable: false
})

xover.listener.on('input::[xo-scope]', function (event) {
	if (event.defaultPrevented) return;
	let elem = event.srcElement;
	if (elem.isContentEditable) {
		elem.addEventListener('focusout', xover.listener.contentEdited);
	}
})

xover.listener.on('click::*[ancestor-or-self::a[@scroll-restoration]]', function (event) {
	let scrollRestoration = this.closest("a[scroll-restoration]").getAttribute("scroll-restoration");
	xover.delay(100).then(() => {
		let meta = window.document.querySelector(`head meta[name=scroll-restoration]`) || window.document.head.appendChild(xover.xml.createNode(`<meta name="scroll-restoration" content="${scrollRestoration}"/>`));
		meta.setAttribute("content", scrollRestoration);
	})
})

xover.listener.on('click::*[ancestor-or-self::a]', function (event) {
	if (event.defaultPrevented) return;
	xover.listener.click.target = event.target;
	xover.delay(250).then(() => xover.listener.click.target = undefined)
	let srcElement = event.target.closest("a");
	if (!srcElement.hasAttribute("href")) return true;
	let url = xover.URL(srcElement.href);//(srcElement ? srcElement.getAttribute("href") : "");

	const target = srcElement.getAttribute('target');
	if (srcElement.hasAttribute('download') || target && target !== '_self'
		|| event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
	const currentURL = this.ownerDocument.location.url;
	if (!url.hash || url.origin !== currentURL.origin || url.pathname !== currentURL.pathname
		|| url.search !== currentURL.search) return;

	const hashtag = url.hash;
	if (hashtag !== undefined && hashtag != this.ownerDocument.location.hash) {
		let custom_event = new xover.listener.Event('beforeHashChange', [hashtag, (window.top || window).location.hash], url)
		window.dispatchEvent(custom_event);
		if (custom_event.defaultPrevented) {
			return event.preventDefault();
		}
	}

	if (srcElement.getAttribute("target") == "_self") {
		xover.site.active = hashtag
		event.preventDefault();
	} else if (url.pathname == this.ownerDocument.location.url.pathname && hashtag != this.ownerDocument.location.hash) {
		xover.site.pushState({ seed: hashtag }, url.toString())
	}
});

xover.listener.on('click::*[ancestor-or-self::a[@href="#"]]', function (event) {
	if (event.defaultPrevented) return;
	//if (!this.closest("menu,.autoscroll-disabled")) {
	//    window.scrollTo({ top: 0 });
	//}
	event.preventDefault();
})

//xover.listener.on(["change", "click"], function (event) {
//    if (event.defaultPrevented) return;
//    xover.dom.bluredElement = event.target;
//    xover.delay(40).then(() => {
//        xover.dom.triggeredByTab = xover.listener.keypress.tabKey;
//    })
//})

//xover.listener.on("click", function (event) {
//    if (event.defaultPrevented) return;
//    xover.delay(40).then(() => {
//        let target_store = event.target.store;
//        if (target_store) {
//            if (target_store.sources.reload.interval.continue) {
//                target_store.sources.reload.interval.continue();
//            }
//            if (xover.listener.keypress.ctrlKey && !xover.listener.keypress.shiftKey && !xover.listener.keypress.altKey/* && target_tag !== (window.top || window).location.hash)*/) {
//                let target_tag = target_store.tag;
//                xover.site.update({ active: target_tag, hash: target_tag });
//            }
//        }
//    })
//})

xover.listener.on(["contextmenu", "focusin"], function (event) {
	if (event.defaultPrevented) return;
	xover.delay(40).then(() => {
		let target = event.target;
		let target_store = target.store;
		if (target_store instanceof xover.Store && (event.type == 'contextmenu' || target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) {
			if (target_store.sources.reload.interval.pause) {
				target_store.sources.reload.interval.pause();
			}
		}
	})
})

var _Network_state = true;
xover.browser.updateIndicator = function () {
	if (navigator.onLine) {
		console.info("online")
		_Network_state = true;
	} else {
		console.warn("offline")
		_Network_state = false;
	}
}
xover.listener.on(["online", "offline"], xover.browser.updateIndicator);
xover.browser.updateIndicator();

Object.defineProperty(xover.string, 'replace', {
	value: function (input, search_text, replace_text, is_regex) {
		let result;
		if (is_regex) {
			let regex = new RegExp(search_text.replace(/([\\"])/, '\\$1'), "ig");
			result = String(input).replace(regex, replace_text)
		} else if (String(input).replaceAll) {
			result = String(input).replaceAll(search_text, replace_text)
		} else {
			let regex = new RegExp(search_text.replace(/([\[\]\(\)\\"])/, '\\$1'), "ig");
			result = String(input).replace(regex, replace_text)
		}
		return result;
	},
	writable: true, enumerable: false, configurable: false
})

xover.string.trim = function (text) {
	if (typeof (text) != "string") return text;
	return text.replace(/\s+$/, '').replace(/^\s+/, '')
}

xover.string.toTitleCase = function (str) {
	/*Code obtained from https://stackoverflow.com/questions/196972/convert-string-to-title-case-with-javascript */
	let i, j, lowers, uppers;
	if (!str) return str;
	if (xover.string.isEmail(str)) {
		return str.toLowerCase();
	} else if (xover.string.isRFC(str) || xover.string.isCURP(str)) {
		return str.toUpperCase();
	}

	str = str.replace(/([^\W_]+[^\s-]*) */g, function (txt) {
		return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
	});

	// Certain minor words should be left lowercase unless 
	// they are the first or last words in the string
	lowers = ['A', 'An', 'The', 'And', 'But', 'Or', 'For', 'Nor', 'As', 'At',
		'By', 'For', 'From', 'In', 'Into', 'Near', 'Of', 'On', 'Onto', 'To', 'With', 'A', 'De', 'Y', 'O'];
	for (let i = 0, j = lowers.length; i < j; i++)
		str = str.replace(new RegExp('\\s' + lowers[i] + '\\s', 'g'),
			function (txt) {
				return txt.toLowerCase();
			});

	// Certain words such as initialisms or acronyms should be left uppercase
	uppers = ['Id', 'Tv', 'RFC', 'CURP', 'Sa', 'Cv', 'Rl'];
	for (let i = 0, j = uppers.length; i < j; i++)
		str = str.replace(new RegExp('\\b' + uppers[i] + '\\b', 'g'),
			uppers[i].toUpperCase());

	return str;
}

xover.string.isRFC = function (str) {
	if (/^([A-Z,Ñ,&]{3,4}([0-9]{2})(0[1-9]|1[0-2])(0[1-9]|1[0-9]|2[0-9]|3[0-1])[A-Z|\d]{3})$/.test(str)) {
		return (true)
	}
	return (false)
}

xover.string.isEmail = function (str) {
	if (/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(str)) {
		return (true)
	}
	return (false)
}

xover.string.isCURP = function (str) {
	if (/^([A-Z]{4}([0-9]{2})(0[1-9]|1[0-2])(0[1-9]|1[0-9]|2[0-9]|3[0-1])[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[A-Z]{3}[0-9A-Z]\d)$/.test(str)) {
		return (true)
	}
	return (false)
}

function isNumericOrMoney(sValue) {
	let sCurrencyPath = /^(?:\$)?(?:\-)?\d{1,3}((?:\,)\d{3})*\.?\d*$/
	return (String(sValue).search(sCurrencyPath) != -1)
}

function isFunction(a) {
	return typeof a == 'function';
}

function existsFunction(path) {
	const root = this ?? globalThis;
	path = path || '';
	try {
		const fn = path.split('.').reduce((obj, key) => obj?.[key], root);
		return typeof fn === "function";
	} catch (e) {
		return false
	}
}

function isObject(a) {
	return (a && typeof a == 'object') || isFunction(a);
}

function isEmpty(str) {
	return (!str || /^\s*$/.test(str));
}

function isNumber(value) {
	return parseFloat(value) == value
}

xover.dom.getCaretPosition = function (elem) {
	let caret_pos, caret_start, caret_end;
	elem = elem instanceof Element && elem || typeof (elem) == 'string' && document.querySelector(elem);
	if (!(elem && elem.value)) return [0];
	if (elem.isContentEditable || (elem.selectionStart || elem.selectionStart == 0)) {
		caret_start = elem.selectionStart;
		caret_end = elem.selectionEnd;
		caret_direction = elem.selectionDirection;
		if (caret_start == caret_end) {
			caret_pos = [caret_start];
		} else if (caret_start > caret_end || caret_direction == 'backward') {
			caret_pos = [caret_end, caret_start];
		} else {
			caret_pos = [caret_start, caret_end];
		}
	}
	else if (document.selection) {
		elem.focus();
		let selection = document.selection.createRange();
		selection.moveStart('character', -elem.value.length);
		caret_pos = selection.text.length;
	}
	return caret_pos;
}

xover.dom.setCaretPosition = function (elem, caret_pos) {
	if (elem && elem.focus) {
		if (!(elem.isContentEditable || (elem.selectionStart || elem.selectionStart == 0) || document.selection)) {
			elem.focus();
		}
		else if (typeof (elem.value) != "undefined") {
			let [start, end] = caret_pos || [];
			if (elem.createTextRange) {
				let range = elem.createTextRange();
				if (end) {
					if (start > end) {
						elem.setSelectionRange(end, start, "backward");
					} else {
						elem.setSelectionRange(start, end);
					}
					xover.site.activeCaret = [start, end];
				} else {
					range.move('character', start);
					range.select();
					xover.site.activeCaret = [start];
				}
			}
			else if (start != null && elem.setSelectionRange) {
				elem.focus();
				if (end) {
					if (start > end) {
						elem.setSelectionRange(end, start, "backward");
					} else {
						elem.setSelectionRange(start, end);
					}
					xover.site.activeCaret = [start, end];
				} else {
					elem.setSelectionRange(start, start);
					xover.site.activeCaret = [start];
				}
			} else {
				elem.focus();
			}
		}
	}
}

xover.dom.elementVisible = function (el, container) {
	if (container.scrollTop > el.offsetTop || container.scrollLeft > el.offsetLeft) {
		return false;
	}
	return true;
}

//xover.data.getScrollPosition = async function (target) {
//    let coordinates = ((target || await xover.stores.active.documentElement || document.createElement('p')).selectNodes('@state:x-position|@state:y-position') || []).reduce((json, attr) => { json[attr.localName.replace('-position', '')] = attr.value; return json; }, {});
//    return coordinates;
//}

xover.dom.getScrollPosition = function (el) {
	let targetDocument = ((document.activeElement || {}).contentDocument || document);
	el = (el || targetDocument.activeElement || targetDocument.querySelector('body'));//(el || window);
	scrollParent = (xover.dom.getScrollParent(el) || targetDocument.querySelector('body'));
	let coordinates =
	{
		x: (scrollParent.pageXOffset !== undefined ? scrollParent.pageXOffset : scrollParent.scrollLeft),
		y: (scrollParent.pageYOffset !== undefined ? scrollParent.pageYOffset : scrollParent.scrollTop),
		target: scrollParent.selector
	}
	return coordinates;
}


xover.dom.setScrollPosition = function (el, coordinates) {
	el = (typeof (el) == 'string' && document.querySelector(el) || el);
	if (el) {
		if (!(coordinates && el.scrollTo)) {
			return;
		}
		el.scrollTo(coordinates.x, coordinates.y);
	}/* else {
        Object.entries(xover.site.get("scrollableElements", {})).map(([selector, coordinates]) => {
            xover.dom.setScrollPosition(selector, coordinates)
        })
    }*/
}

xover.dom.getScrollParent = function (el) {
	if (el == null) {
		return null;
	}
	if (el.scrollHeight > el.clientHeight && (el.scrollTop || el.scrollLeft)) {
		return el;
	} else {
		return xover.dom.getScrollParent(el.parentNode);
	}
}

Object.defineProperty(xover.site, 'getScrollableElements', {
	value: function (scope) {
		let target = (scope || (document.activeElement || {}).contentDocument || document);
		function isScrollable(el) {
			//return el.scrollHeight >= el.clientHeight && (el.scrollTop || el.scrollLeft);
			// Check if the element has overflow and overflow-y set to auto or scroll
			if (!(el instanceof HTMLElement)) return false;
			const overflowY = window.getComputedStyle(el).overflowY;
			const overflowX = window.getComputedStyle(el).overflowX;
			return (overflowY === 'scroll' || overflowY === 'auto' ||
				overflowX === 'scroll' || overflowX === 'auto');
		}

		//xover.stores.active.selectNodes("//*[@state:x-position]").filter(node => {
		//    (node.getAttribute("state:x-position") > 0 || node.getAttribute("state:y-position") > 0)/* && document.querySelector(`#${node.getAttributeNS("http://panax.io/xover", "id")}`)*/
		//});
		return [...(scope && [scope] || []), ...target.querySelectorAll("*")].filter(scope => isScrollable(scope));
	}
})

//xover.dom.updateScrollableElements = function (el) {
//    let target = (el || (document.activeElement || {}).contentDocument || document);
//    Object.keys(xover.site.scrollableElements).filter(selector => document.querySelector(selector)).forEach(selector => xover.site.scrollableElements[selector] = xover.dom.getScrollPosition(document.querySelector(selector))); //Updates all scrollable elements in sight even if they are not longer scrollable.
//    let scrollable = xover.site.getScrollableElements(target);
//    scrollable.map(el => {
//        let coordinates = xover.dom.getScrollPosition(el);
//        path = el.selector;
//        xover.site.scrollableElements[path] = { x: coordinates.x, y: coordinates.y }
//    });
//    //xover.site.scrollableElements = xover.site.scrollableElements;
//    ////xover.stores.active.selectNodes("//*[@state:x-position]").filter(node => {
//    ////    return (node.getAttribute("state:x-position") > 0 || node.getAttribute("state:y-position") > 0)/* && document.querySelector(`#${node.getAttributeNS("http://panax.io/xover", "id")}`)*/
//    ////}).map(node => {
//    ////    xover.site.scrollableElements[node.getAttributeNS("http://panax.io/xover", "id")] = {}
//    ////    xover.site.scrollableElements[node.getAttributeNS("http://panax.io/xover", "id")]["x"] = node.getAttribute("state:x-position");
//    ////    xover.site.scrollableElements[node.getAttributeNS("http://panax.io/xover", "id")]["y"] = node.getAttribute("state:y-position");
//    ////});
//}

xover.dom.getNextElement = function (src) {
	src = (src || document.activeElement)
	context = (/*document.querySelector('main form') || */document.querySelector('main'));
	let focussableElements = 'a:not([disabled]), button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([disabled]):not([tabindex="-1"])';
	if (src) {
		let focussable = Array.prototype.filter.call(context.querySelectorAll(focussableElements),
			function (element) {
				//check for visibility while always include the current activeElement 
				return element.offsetWidth > 0 || element.offsetHeight > 0 || element === src
			});
		focussable = focussable.filter(el => el.tabIndex != -1);
		let index = focussable.indexOf(src);
		if (index > -1) {
			let nextElement = focussable[index + 1] || focussable[0];
			return nextElement;
		}
	}
}

xover.dom.getPrecedingElement = function (src) {
	src = (src || document.activeElement)
	context = (/*document.querySelector('main form') || */document.querySelector('main'));
	let focussableElements = 'a:not([disabled]), button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([disabled]):not([tabindex="-1"])';
	if (src) {
		let focussable = Array.prototype.filter.call(context.querySelectorAll(focussableElements),
			function (element) {
				//check for visibility while always include the current activeElement 
				return element.offsetWidth > 0 || element.offsetHeight > 0 || element === src
			});
		focussable = focussable.filter(el => el.tabIndex != -1);
		let index = focussable.indexOf(src);
		if (index > -1) {
			let nextElement = focussable[index - 1] || focussable[0];
			return nextElement;
		}
	}
}

xover.dom.focusNextElement = function () {
	let nextElement = xover.dom.getNextElement();
	nextElement.focus();
}

xover.debug.brokenXmlAttributes = function (node) {
	return node.selectNodes(`@*`).filter(attr => (!attr.prefix && attr.name.indexOf(':') != -1))
}

class TimeoutError extends Error {
	constructor(message = 'Timeout waiting for condition to be met!') {
		super(message);
		this.name = 'TimeoutError';
	}
}

//xover.listener.on('mouseup::textarea', function () {
//    let el = event.srcElement;
//    let scope = el.scope;
//    if (!scope) return;
//    if (scope instanceof Attr) {
//        scope.parentNode.set(`height:${scope.localName}`, el.offsetHeight, { silent: true });
//        scope.parentNode.set(`width:${scope.localName}`, el.offsetWidth, { silent: true });
//    } else {
//        scope.set('state:height', el.offsetHeight, { silent: true });
//        scope.set('state:width', el.offsetWidth, { silent: true });
//    }
//});

xover.listener.on(['change::*[value][xo-slot]:not([onchange]):not([type*="time"]):not([type*="date"])', 'change::*[value][name]:not([onchange]):not([type*="time"]):not([type*="date"])', 'change::*[xo-slot="value"][name]:not([onchange]):not([type*="time"]):not([type*="date"])', 'focusout::*[xo-slot][type*="time"]', 'focusout::*[xo-slot][type*="date"]', 'change::progress,[role=progress][value]'], function () {
	if ((this.namespaceURI || '').indexOf("http://www.w3.org") != 0) return;
	if (this.type === 'date' && this.value != '' && !isValidISODate(this.value) || this.preventChangeEvent) {
		this.preventChangeEvent = undefined;
		event && event.preventDefault();
		return;
	}
	let srcElement = this;
	let scope = this.scope;
	if (!scope) return;
	//let _attribute = scope instanceof Attr && scope.name || scope instanceof Text && 'text()' || undefined;
	let prototype = srcElement;
	let valueDescriptor;
	while ((prototype = Object.getPrototypeOf(prototype)) && prototype !== HTMLElement.prototype) {
		valueDescriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
		if (valueDescriptor) break;
	}
	let value = valueDescriptor && typeof valueDescriptor.get === 'function' ? srcElement.value : srcElement.getAttribute('value');
	if (srcElement instanceof HTMLInputElement && ['checkbox', 'radio'].includes(srcElement.type) && !srcElement.checked) value = null;
	if ([Node.ATTRIBUTE_NODE, Node.TEXT_NODE].includes(scope.nodeType)) {
		scope.set(value);
	} //else if (scope instanceof Node) {
	//    _attribute && scope.set(_attribute, value);
	//}
})

//xover.listener.on(['change::input[type="file"]'], async function () {
//    let srcElement = this;
//    if (!(srcElement.files && srcElement.files[0])) return;
//    let store = await xover.storehouse.files;
//    let scope = this.scope;
//    if (!scope || scope.nodeType === Node.COMMENT_NODE) return;
//    let _attribute = scope instanceof Attr && scope.name || scope instanceof Text && 'text()' || undefined;
//    store.add(srcElement.files).forEach(record => {
//        [...srcElement.ownerDocument.querySelectorAll(`*[for="${srcElement.id}"] img`)].forEach(img => img.src = record.uid);
//        if (scope instanceof Text || _attribute === 'text') {
//            scope.set(record.uid);
//        } else if (scope instanceof Attr || _attribute) {
//            let { prefix, name: attribute_name } = xover.xml.getAttributeParts(_attribute);
//            scope = scope instanceof Attr ? scope.ownerElement : scope;
//            let metadata = Object.assign({}, xover.string.getFileParts(record.saveAs), record, { name: record.file["name"], type: record.file["type"] });
//            delete metadata["file"];
//            scope.set(_attribute, record.uid);
//            //scope.set(`metadata:${attribute_name}`, metadata);
//            if (metadata.name) {
//                scope.set(`text:${attribute_name}`, metadata.name);
//            }
//        }
//    })
//})

xover.dom.fileManager = async function (files) {
	if (!(files[0])) return [];
	let database = await xover.storehouse.files;
	let cached_files = database.add(files);
	let file_value = cached_files.map(record => {
		let metadata = Object.assign({}, xover.string.getFileParts(record.saveAs), record, { name: record.file["name"], type: record.file["type"] });
		return `${record.uid}?name=${metadata.name}`
	});
	return file_value;
}

xover.listener.on(['change::input[type="file"]'], async function () {
	let srcElement = this;
	let scope = this.scope;
	if (!scope) return;
	let file_string = await xover.dom.fileManager(srcElement.files);
	scope.set(file_string.join(";"));
})

xover.listener.on(`change?old^="blob"&!element.namespaceURI~="xhtml"::@*[.='']`, async function ({ value, old: file }) {
	let database = await xover.storehouse.files;
	let removed_file = await database.delete(file.split(`?`)[0]);
	return removed_file;
})

xover.modernize().catch(error => console.error('XOver modernization failed', error));

xover.dom.toExcel = (function (table, name) {
	if (!table.nodeType) table = document.getElementById(table);
	table = table.cloneNode(true);
	[...table.querySelectorAll('.non_printable,input,select,textarea,button,svg,.dropdown')].forEach(el => el.remove());
	let myBlob = new Blob(["\ufeff" + table.outerHTML], { type: 'application/vnd.ms-excel;charset=utf-8' });
	let url = window.URL.createObjectURL(myBlob);
	let a = document.createElement("a");
	document.body.appendChild(a);
	a.href = url;
	a.download = name.replace(/^[^\d\w]/, '');
	a.click();
	setTimeout(function () { window.URL.revokeObjectURL(url); }, 0);
});

//document.addEventListener('mousedown', function (event) {
//    if (event.shiftKey) {
//        event.preventDefault();
//    }
//});

xover.listener.on(['load', 'change::meta[name=scroll-restoration]'], function () {
	xover.site.scrollRestoration = (document.querySelector('meta[name=scroll-restoration]') || document.createElement('p')).getAttribute("content") || history.scrollRestoration
});

xover.listener.on('login', async function ({ request: loginRequest }) {
	delete xover.session.authenticationStore;
	const origin = loginRequest?.url?.origin;
	if (!origin) return;

	await Promise.all([...xover.requests.suspended]
		.filter(request => request.url?.origin === origin && request.response?.url?.origin === origin
			&& request.response.status === 401 && request.settings.resumable !== false
			&& typeof request.settings.authentication === "string" && request.settings.authentication.startsWith("#"))
		.map(async request => {
			// A fast login can finish before the 401 handler suspends its attempt.
			const response = request.response;
			await request.attempting;
			if (request.state !== "suspended" || request.response !== response
				|| request.controller?.signal.aborted || typeof request.resume !== "function") return;
			request.resume();
		}));
}, { priority: -1 });

xover.listener.on("failure", function ({ event, request, response, statusCodes }) {
	if (!response || statusCodes.ignored.includes(response.status)) return;
	let rendered_response = response.render();
	if (statusCodes.resumable.includes(response.status)) {
		event.preventDefault();
	}
	if (response.status === 412) {
		xover.ensureSuspense(response).suspense.then(() => request.resume && request.resume());
	}
	return rendered_response;
});

xover.listener.on('Response:reject', function ({ event, response = {}, request = {} }) {
	if (!response.ok && ((request.url || {}).pathname || '').indexOf(`.manifest`) != -1) {
		event.preventDefault();
	}
})

xover.authenticationFailure = function ({ event, response, request }) {/*TODO: Revisar este cambio de la IA*/
	let login = (xover.manifest.server || {}).login;
	if (request.settings.resumable === false || login == null || login === false
		|| response.url.origin !== xover.URL(login).origin) return;

	// Never await the next attempt here: the failure dispatcher must finish
	// suspending this attempt and release request.attempting before resume().
	let resume = () => xover.delay(1)
		.then(() => request.attempting)
		.then(() => { if (request.resume) request.resume(); });

	return Promise.resolve(response.body).then(body => {
		let challenge = response.headers.get('WWW-Authenticate') || '';
		let invalid_token = body && body.code === 'invalid_token'
			|| /(?:^|[,\s])error\s*=\s*(?:"invalid_token"|invalid_token)(?=\s|,|$)/i.test(challenge);
		if (invalid_token && !request.authenticationRetries) {
			event.preventDefault();
			Object.defineProperty(request, 'authenticationRetries', {
				value: 1,
				writable: true,
				configurable: true
			});
			delete xover.session.id_token;
			delete xover.session.authorization;
			request.headers.delete('authorization');
			request.applyManifestHeaders();
			resume();
			return;
		}

		let authentication = request.settings.authentication;
		if (authentication === undefined || authentication === false) return;
		// Session contracts such as "guest:any" and "notify" remain available
		// to application listeners; only #store contracts render generic UI.
		if (authentication === 'notify' || typeof authentication !== 'string' || !authentication.startsWith('#')) return;
		let login_store = xover.stores[authentication];
		if (!login_store) return;

		event.preventDefault();
		return login_store.render(request);
	});
}

xover.listener.on('Response:failure?status=401', xover.authenticationFailure)

xover.listener.on('SyntaxError', function (e) {
	console.error(e)
})

xover.listener.on('ErrorEvent', function (event) {
	if (!event.lineno) return;
	let args = { message: event.message, filename: event.filename, lineno: event.lineno, colno: event.colno }
	console.error(event.message, args)
	if (!xover.session.debug) return;
	xover.dom.alert(args);
	event.preventDefault();
})

xover.listener.on('Response:failure?status=499', function ({ }) {
	event.preventDefault()
})

xover.listener.on('LoadError', function ({ message }) {
	console.error(message)
})

class LoadError extends Error {
	constructor(message, options = {}) {
		super(message)
		this.name = 'LoadError'
		Object.assign(this, options);
		Error.captureStackTrace?.(this, LoadError);
	}
}

xover.listener.on('AbortError', function () {
	return false;
})

xover.listener.on('NetworkError', function (e) {
	console.error(e)
})

xover.listener.on(['unhandledrejection', 'error'], async (event) => {
	if (event.defaultPrevented || event.cancelBubble) {
		return;
	}
	event.preventDefault && event.preventDefault();
	if (event.type == 'error') {
		let error_event = new xover.listener.Event(event.constructor.name, {}, event);
		window.dispatchEvent(error_event);
		if (error_event.defaultPrevented || error_event.cancelBubble) return;
	}
	try {
		await xover.ready;
		let reason = event.error || event.message || event.reason;
		if (!reason || reason == 'Script error.') return;
		// Cancelling a request is an expected control-flow outcome.  Its promise
		// may reach the global rejection handler when the caller has nothing else
		// to do, but it must not be reported as an application error.
		if (reason && reason.name === 'AbortError') return;
		//if (!(/*typeof (reason) == 'string' || */reason instanceof Error)) {
		let unhandledrejection_event = new xover.listener.Event(`reject`, { ...reason }, reason);
		window.dispatchEvent(unhandledrejection_event);
		if (unhandledrejection_event.defaultPrevented) return;
		if ((unhandledrejection_event.detail || {}).returnValue) {
			reason = unhandledrejection_event.detail.returnValue;
		}
		//}
		if (reason && reason.stack) console.error(reason.stack)
		if (reason instanceof SyntaxError || reason instanceof TypeError || reason instanceof DOMException || reason instanceof Error) {
			if (xover.listener.has(reason.name)) {
				window.dispatchEvent(new xover.listener.Event(reason.name, { message: reason.message, stack: reason.stack, ...reason }, reason));
			} else {
				String(reason).alert()
				console.error(reason.stack || reason)
			}
		} else if (reason instanceof HTMLElement) {
			xover.dom.alert(reason);
		} else if (reason.nodeType === Node.COMMENT_NODE) {
			console.warn(`${reason}`);
		} else if (typeof (reason.render) != 'undefined') {
			reason.render();
		} else {
			String(reason).alert()
		}
	} catch (e) {
		console.error(e);
	}
});

/**
 * basepath
 * -------
 * Defines the deployment root of the current project.
 *
 * In many deployments the project root is not the same as the server root.
 * Example:
 *
 *   Server root:   http://localhost/
 *   Project root:  http://localhost/proyecto/
 *
 * If a resource is requested using "/recurso.html":
 *
 *   Without basepath → http://localhost/recurso.html
 *   With basepath    → http://localhost/proyecto/recurso.html
 *
 * The basepath allows the framework to treat "/" as the project root instead
 * of the server root. This is especially useful when:
 *
 * - Running locally under subfolders (localhost/proyecto/)
 * - Hosting under GitHub Pages or similar subpaths
 * - Working with repositories embedded inside other repositories
 * - Deploying multiple apps under the same domain
 *
 * The server may initialize this value using the HTTP header:
 *
 *   X-Basepath: proyecto
 *
 * which is retrieved during application bootstrap:
 *
 *   fetch(location.href, { method: 'HEAD' })
 *
 * Once defined, URL utilities in xover use this value to resolve paths
 * consistently across environments.
 */
fetch(window.location.href, { method: 'HEAD' })
	.then(response => {
		let basepath = response.headers.get('X-Basepath') || ''
		basepath = basepath.replace(/^\/|\/$/g, '')
		location.basepath = basepath
	})
	.catch(error => {
		console.error("Failed to retrieve basepath header:", error)
	})

xo.listener.on(`versionChange`, function (onAccept) {
	if (confirm(`New version available. Refresh to apply?`)) {
		onAccept(); // Triggers SKIP_WAITING
	}
})

