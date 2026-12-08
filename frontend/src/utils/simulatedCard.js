const TEST_CARDS = new Map([
  ['4111111111111111', { brand: 'Visa', outcome: 'approved' }],
  ['5555555555554444', { brand: 'Mastercard', outcome: 'approved' }],
  ['4000000000000002', { brand: 'Visa', outcome: 'rejected' }]
]);

function luhnValid(number) {
  let sum = 0;
  let doubleDigit = false;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

export function formatCardNumber(value) {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function validateSimulatedCard(card, now = new Date()) {
  const errors = {};
  const holder = typeof card.titular === 'string' ? card.titular.trim() : '';
  if (holder.length < 2 || holder.length > 80 || !/^[\p{L}\p{M} .'-]+$/u.test(holder)) {
    errors.titular = 'Ingresa el nombre del titular usando solo letras.';
  }

  const rawNumber = typeof card.numero_tarjeta === 'string' ? card.numero_tarjeta : '';
  if (!/^[\d -]+$/.test(rawNumber)) {
    errors.numero_tarjeta = 'Ingresa un número de tarjeta de prueba válido.';
  }
  const number = rawNumber.replace(/[ -]/g, '');
  const testCard = TEST_CARDS.get(number);
  if (!errors.numero_tarjeta && (!testCard || !luhnValid(number))) {
    errors.numero_tarjeta = 'Usa una tarjeta de prueba Visa o Mastercard válida.';
  }

  const expiry = typeof card.vencimiento === 'string' ? card.vencimiento : '';
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) {
    errors.vencimiento = 'Ingresa el vencimiento en formato MM/AA.';
  } else {
    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      errors.vencimiento = 'La tarjeta de prueba está vencida.';
    }
  }

  if (typeof card.cvv !== 'string' || !/^\d{3}$/.test(card.cvv)) {
    errors.cvv = 'El CVV debe tener 3 dígitos.';
  }

  const firstError = Object.entries(errors)[0];
  if (firstError) return { error: firstError[1], field: firstError[0], errors };
  return testCard;
}
