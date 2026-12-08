const PSE_BANKS = new Set(['bancolombia', 'davivienda', 'bogota', 'bbva', 'cajasocial']);
const DOCUMENT_PATTERNS = {
  cc: /^\d{6,10}$/,
  ce: /^[a-zA-Z0-9]{6,12}$/,
  ti: /^\d{6,10}$/,
  nit: /^\d{9,10}$/,
  pasaporte: /^[a-zA-Z0-9]{5,15}$/
};

function validEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(value.trim());
}

export function validateSimulatedMethod(method, details = {}) {
  if (method === 'nequi') {
    if (!/^3\d{9}$/.test(details.celular || '')) return { error: 'Ingresa un celular colombiano de 10 dígitos.' };
    if (details.codigo_confirmacion !== '123456') return { error: 'El código de prueba de Nequi es 123456.' };
    return {};
  }

  if (method === 'pse') {
    if (!PSE_BANKS.has(details.banco)) return { error: 'Selecciona un banco disponible para PSE.' };
    const documentPattern = DOCUMENT_PATTERNS[details.tipo_documento];
    if (!documentPattern || !documentPattern.test(details.documento || '')) {
      return { error: 'Ingresa un documento válido para el tipo seleccionado.' };
    }
    if (!validEmail(details.correo)) return { error: 'Ingresa un correo válido para PSE.' };
    return {};
  }

  if (method === 'bancolombia') {
    const account = details.cuenta_o_celular || '';
    if (!/^(?:3\d{9}|\d{6,20})$/.test(account)) {
      return { error: 'Ingresa un celular colombiano o número de cuenta ficticio válido.' };
    }
    if (details.codigo_confirmacion !== '123456') return { error: 'El código de prueba de Bancolombia es 123456.' };
    return {};
  }

  if (method === 'paypal' && !validEmail(details.correo)) {
    return { error: 'Ingresa un correo válido para PayPal.' };
  }

  return method === 'paypal' ? {} : { error: 'El método de pago seleccionado no está disponible.' };
}
