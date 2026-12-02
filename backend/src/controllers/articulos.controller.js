const articulosService = require('../services/articulos.service');

async function list(req, res, next) {
  try {
    return res.json({ ok: true, data: await articulosService.listArticulos() });
  } catch (error) {
    return next(error);
  }
}

async function getById(req, res, next) {
  try {
    return res.json({ ok: true, data: await articulosService.getArticuloById(req.params.id) });
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  try {
    const data = await articulosService.createArticulo(req.body, req.user.id);
    return res.status(201).json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function update(req, res, next) {
  try {
    const data = await articulosService.updateArticulo(req.params.id, req.body);
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function remove(req, res, next) {
  try {
    const data = await articulosService.deleteArticulo(req.params.id);
    const message = data.archivado
      ? 'El artículo tiene pedidos asociados, por eso se archivó: ya no se muestra en la tienda y el historial se conserva'
      : 'Artículo eliminado';
    return res.json({ ok: true, message, data });
  } catch (error) {
    return next(error);
  }
}

async function uploadImage(req, res, next) {
  try {
    const data = await articulosService.setArticuloImagen(req.params.id, req.body);
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function removeImage(req, res, next) {
  try {
    const data = await articulosService.removeArticuloImagen(req.params.id);
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function addImage(req, res, next) {
  try {
    const data = await articulosService.addArticuloImagen(req.params.id, req.body);
    return res.status(201).json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function removeImageById(req, res, next) {
  try {
    const data = await articulosService.removeArticuloImagenById(req.params.id, req.params.imageId);
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

module.exports = { list, getById, create, update, remove, uploadImage, removeImage, addImage, removeImageById };
