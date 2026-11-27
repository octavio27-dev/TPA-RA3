const API_URL = 'https://dummyjson.com/products/category/mobile-accessories?limit=8&select=id,title,description,category,price,thumbnail';

export const apiExternaService = {
  async listarProductosReferencia() {
    let response;
    try {
      response = await fetch(API_URL);
    } catch {
      throw new Error('No se pudo contactar con DummyJSON. Verifica tu conexión a Internet.');
    }
    if (!response.ok) {
      throw new Error(`La API externa respondió con el estado ${response.status}.`);
    }
    const data = await response.json();
    if (!Array.isArray(data.products)) {
      throw new Error('La respuesta de la API externa no tiene el formato esperado.');
    }
    return data.products;
  }
};
