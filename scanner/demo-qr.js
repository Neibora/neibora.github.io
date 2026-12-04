// Demo issuers only. Each verification key is bound to its own coto.
const issuers = new Map([
  ['EM01', {coto:'Cantabria', slug:'cantabria', prefix:'CT', streets:{s:'Santander',c:'Cantabria'},
    x:'Rs3FKji0CYTGCSylQcyfp6ma4PpkPAzrDwYOynzdPlU', y:'cY2MA33jJMLXyYKPxi49oyIdDz6tx5AfEHGxiWbV40w'}],
  ['EM02', {coto:'Asturias', slug:'asturias', prefix:'AS', streets:{o:'Oviedo',av:'Avilés'},
    x:'OimlmD23heQFIOYNTtVHomOQ2bJoIw9mkv9NbCS2Ydk', y:'LTTkmvf3Qt08EOrD8eefC6cMYlg_m9LRLYza_VGeT7I'}],
  ['EM03', {coto:'Galicia', slug:'galicia', prefix:'GA', streets:{o:'Oviedo',av:'Avilés'},
    x:'mId5IDH-43B1F16eAYfmdAr0LcVOqdavT5C1vEMGE8s', y:'lrBNOA4-7iI77n-UdyRZ_BEBPaYaVnMOPBLotOmtP7o'}],
  ['EM04', {coto:'Andalucía', slug:'andalucia', prefix:'AN', streets:{m:'Malaga',co:'Córdoba'},
    x:'DZRnE4S__QLuwPxq142Gu30MRE8j3Euop-A4E9s_dCU', y:'HAgLrYDM009Am5LZVeNQJuMuDYMYcHYEZ1WmBRLg8nM'}]
]);
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };
const MAX_LENGTH = 1800;
const INVALID = 'El contenido del QR de demostración no tiene el formato esperado.';
const names = new Map([['v', 'Visita'], ['r', 'Repartidor']]);
const purposes = new Map([['visita', 'Visita personal'], ['paquete', 'Entrega de paquete']]);
const transports = new Map([['a', 'Automóvil'], ['b', 'Bicicleta']]);
const supportedHouses = new Set([12, 18, 24, 36]);

function card(issuerId, reference, role, streetCode, number, file) {
  const {slug,coto,streets} = issuers.get(issuerId);
  const street = streets[streetCode];
  return {issuerId, slug, coto, reference, role, street, number, src:'./samples/'+file+'.png',
    title: role === 'v' ? 'Visita en automóvil' : 'Entrega en bicicleta',
    description: coto+' · '+street+' · Casa '+number+' · '+reference};
}
export const SAMPLES = [
  card('EM01','CT-001','v','s',12,'visita'),
  card('EM01','CT-002','r','c',18,'reparto'),
  card('EM02','AS-001','v','o',24,'asturias-visita'),
  card('EM02','AS-002','r','av',36,'asturias-reparto'),
  card('EM03','GA-001','v','o',18,'galicia-visita'),
  card('EM03','GA-002','r','av',12,'galicia-reparto'),
  card('EM04','AN-001','v','m',36,'andalucia-visita'),
  card('EM04','AN-002','r','co',24,'andalucia-reparto')
];

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error(INVALID);
  let binary;
  try {
    binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  } catch {
    throw new Error(INVALID);
  }
  const canonical = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (canonical !== value) throw new Error(INVALID);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function readFields(bytes, keyId, issuer) {
  let record;
  try {
    record = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  } catch {
    throw new Error(INVALID);
  }
  if (!Array.isArray(record) || record.length !== 10) throw new Error(INVALID);
  const [reference, coto, role, name, street, number, purpose, medium, plate, company] = record;
  const validText = text => typeof text === 'string' && /^[\p{L}\p{M} .'-]{1,72}$/u.test(text) && text.trim() === text;
  if (typeof reference !== 'string' || !/^[A-Z]{2}-\d{3}$/.test(reference) || !reference.startsWith(issuer.prefix+'-') || coto !== issuer.slug ||
      !names.has(role) || !validText(name) || typeof street !== 'string' || !Object.hasOwn(issuer.streets,street) || !supportedHouses.has(number) ||
      !purposes.has(purpose) || !transports.has(medium) ||
      (medium === 'a' ? typeof plate !== 'string' || !/^DEMO-\d{3}$/.test(plate) : plate !== '') ||
      (role === 'r' ? !validText(company) : company !== '')) throw new Error(INVALID);
  const streetName = issuer.streets[street];
  const fields = [
    ['Tipo de persona', names.get(role)], ['Nombre', name], ['Destino', issuer.coto+' · ' + streetName + ' · Casa ' + number],
    ['Asunto', purposes.get(purpose)], ['Medio de ingreso', transports.get(medium)]
  ];
  if (plate) fields.push(['Placas', plate]);
  if (company) fields.push(['Empresa', company]);
  return {
    fields, issuer: 'Terminal de demostración · '+issuer.coto, issuerId:keyId, coto:issuer.coto, reference, simulation: true,
    data: {role, name, street:streetName, number, purpose, medium: transports.get(medium), plate, company}
  };
}

/** The multi-coto guard desk derives the destination from the verified payload. */
export async function readDemoPass(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('NBD1.')) {
    throw new Error('Este código no es un pase de demostración de Neibora.');
  }
  if (raw.length > MAX_LENGTH) throw new Error(INVALID);
  const parts = raw.split('.');
  if (parts.length !== 4) throw new Error(INVALID);
  const [version, keyId, encoded, seal] = parts;
  const issuer = issuers.get(keyId);
  if (!issuer) throw new Error('El emisor de este QR no está registrado en la demo.');
  if (seal.length !== 86) throw new Error(INVALID);
  const signature = decodeBase64Url(seal);
  const payload = decodeBase64Url(encoded);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Abre el escáner por HTTPS para comprobar la firma del emisor.');
  const key = await subtle.importKey('jwk', {kty:'EC',crv:'P-256',x:issuer.x,y:issuer.y,key_ops:['verify']}, P256, false, ['verify']);
  const message = new TextEncoder().encode([version, keyId, encoded].join('.'));
  if (!await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, message)) {
    throw new Error('La firma no coincide con el emisor de demostración. Revisa el código.');
  }
  return readFields(payload,keyId,issuer);
}

/** The standalone scanner also enforces the coto selected by the operator. */
export async function verifyDemoQR(raw, selectedCoto) {
  const pass = await readDemoPass(raw);
  const normalized = value => value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if (typeof selectedCoto !== 'string' || normalized(selectedCoto) !== normalized(pass.coto)) {
    throw new Error('Este QR pertenece a '+pass.coto+'. Revisa el coto seleccionado.');
  }
  return pass;
}
