// The fixed demonstration issuer has no relationship to a residential access controller.
const ISSUER = { id: 'EM01', name: 'Terminal de demostración · Cantabria' };
const VERIFY_KEY = {
  kty: 'EC', crv: 'P-256',
  x: 'Rs3FKji0CYTGCSylQcyfp6ma4PpkPAzrDwYOynzdPlU',
  y: 'cY2MA33jJMLXyYKPxi49oyIdDz6tx5AfEHGxiWbV40w',
  key_ops: ['verify']
};
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };
const MAX_LENGTH = 1800;
const INVALID = 'El contenido del QR de demostración no tiene el formato esperado.';
const names = new Map([['v', 'Visita'], ['r', 'Repartidor']]);
const streets = new Map([['s', 'Santander'], ['c', 'Cantabria']]);
const purposes = new Map([['visita', 'Visita personal'], ['paquete', 'Entrega de paquete']]);
const transports = new Map([['a', 'Automóvil'], ['b', 'Bicicleta']]);
const supportedHouses = new Set([12, 18, 24, 36]);

export const SAMPLES = [
  {src: './samples/visita.png', title: 'Visita en automóvil', description: 'Nombre, destino, motivo y placas de ejemplo.'},
  {src: './samples/reparto.png', title: 'Entrega en bicicleta', description: 'Repartidor, empresa y domicilio de entrega ficticios.'}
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

function readFields(bytes, selectedCoto) {
  let record;
  try {
    record = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  } catch {
    throw new Error(INVALID);
  }
  if (!Array.isArray(record) || record.length !== 10) throw new Error(INVALID);
  const [reference, coto, role, name, street, number, purpose, medium, plate, company] = record;
  const validText = text => typeof text === 'string' && /^[\p{L}\p{M} .'-]{1,72}$/u.test(text) && text.trim() === text;
  if (typeof reference !== 'string' || !/^CT-\d{3}$/.test(reference) || coto !== 'cantabria' ||
      !names.has(role) || !validText(name) || !streets.has(street) || !supportedHouses.has(number) ||
      !purposes.has(purpose) || !transports.has(medium) ||
      (medium === 'a' ? typeof plate !== 'string' || !/^DEMO-\d{3}$/.test(plate) : plate !== '') ||
      (role === 'r' ? !validText(company) : company !== '')) throw new Error(INVALID);
  if (typeof selectedCoto !== 'string' || selectedCoto.trim().toLowerCase() !== coto) {
    throw new Error('Este QR pertenece a Cantabria. Revisa el coto seleccionado.');
  }
  const fields = [
    ['Tipo de persona', names.get(role)], ['Nombre', name], ['Destino', 'Cantabria · ' + streets.get(street) + ' · Casa ' + number],
    ['Asunto', purposes.get(purpose)], ['Medio de ingreso', transports.get(medium)]
  ];
  if (plate) fields.push(['Placas', plate]);
  if (company) fields.push(['Empresa', company]);
  return { fields, issuer: ISSUER.name, coto: 'Cantabria', reference, simulation: true };
}

/** Read one signed demo snapshot locally. The selected coto comes from the operator's screen. */
export async function verifyDemoQR(raw, selectedCoto) {
  if (typeof raw !== 'string' || !raw.startsWith('NBD1.')) {
    throw new Error('Este código no es un pase de demostración de Neibora.');
  }
  if (raw.length > MAX_LENGTH) throw new Error(INVALID);
  const parts = raw.split('.');
  if (parts.length !== 4) throw new Error(INVALID);
  const [version, keyId, encoded, seal] = parts;
  if (keyId !== ISSUER.id) throw new Error('El emisor de este QR no está registrado en la demo.');
  if (seal.length !== 86) throw new Error(INVALID);
  const signature = decodeBase64Url(seal);
  const payload = decodeBase64Url(encoded);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Abre el escáner por HTTPS para comprobar la firma del emisor.');
  const key = await subtle.importKey('jwk', VERIFY_KEY, P256, false, ['verify']);
  const message = new TextEncoder().encode([version, keyId, encoded].join('.'));
  if (!await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, message)) {
    throw new Error('La firma no coincide con el emisor de demostración. Revisa el código.');
  }
  return readFields(payload, selectedCoto);
}
