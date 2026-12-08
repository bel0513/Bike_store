import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Bike, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { getArticulos } from '../services/articulos.service';
import { ACCESSORY_CATEGORIES, BICYCLE_CATEGORIES, CATEGORIES, categoryLabel, formatCOP, variantOptions } from '../utils/catalog';
import { discountedPrice } from '../utils/pricing';

const ITEMS_PER_PAGE = 9;
const BIKE_CATEGORY_LABELS = {
  montaña: 'MTB / Montaña',
  carretera: 'Ruta / Carretera',
  urbana: 'Urbana / Paseo',
  eléctrica: 'Eléctricas'
};

function FilterCheckbox({ checked, onChange, label, count }) {
  return <label className="filter-option"><input type="checkbox" checked={checked} onChange={onChange} /><span>{label}</span><small>{count}</small></label>;
}

export default function CategoryPage({ allCategories = false, family = null }) {
  const { slug = '' } = useParams();
  const category = allCategories ? null : CATEGORIES.find((item) => item.slug === slug);
  const [articles, setArticles] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recommended');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedSizes, setSelectedSizes] = useState([]);
  const [priceRange, setPriceRange] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    getArticulos()
      .then((data) => { if (active) setArticles(data); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setSelectedCategories(category ? [category.slug] : []);
    setSelectedBrands([]);
    setSelectedSizes([]);
    setPriceRange(null);
    setCurrentPage(1);
  }, [category?.slug, family]);

  const scopeFamily = family || category?.family || 'all';
  const isBicycleCatalog = scopeFamily === 'bicycle';
  const filterCategories = scopeFamily === 'bicycle' ? BICYCLE_CATEGORIES : scopeFamily === 'accessory' ? ACCESSORY_CATEGORIES : CATEGORIES;
  const scopedArticles = useMemo(() => articles.filter((article) => {
    if (scopeFamily === 'all') return true;
    return (BICYCLE_CATEGORIES.some((item) => item.slug === article.categoria) ? 'bicycle' : 'accessory') === scopeFamily;
  }), [articles, scopeFamily]);

  const priceBounds = useMemo(() => {
    const prices = scopedArticles.map(discountedPrice).filter(Number.isFinite);
    if (!prices.length) return { min: 0, max: 0 };
    return {
      min: Math.floor(Math.min(...prices) / 100000) * 100000,
      max: Math.ceil(Math.max(...prices) / 100000) * 100000
    };
  }, [scopedArticles]);
  const priceMin = priceRange?.min ?? priceBounds.min;
  const priceMax = priceRange?.max ?? priceBounds.max;
  const priceStep = Math.max(1000, Math.ceil((priceBounds.max - priceBounds.min) / 40));

  const brands = useMemo(() => [...new Set(scopedArticles.map((item) => (item.marca || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [scopedArticles]);
  const sizes = useMemo(() => [...new Set(scopedArticles.flatMap((item) => variantOptions(item).sizes))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })), [scopedArticles]);

  const results = useMemo(() => {
    let list = [...scopedArticles];
    if (selectedCategories.length) list = list.filter((item) => selectedCategories.includes(item.categoria));
    if (selectedBrands.length) list = list.filter((item) => selectedBrands.includes((item.marca || '').trim()));
    if (selectedSizes.length) list = list.filter((item) => variantOptions(item).sizes.some((size) => selectedSizes.includes(size)));
    if (priceBounds.max > priceBounds.min || priceRange) list = list.filter((item) => discountedPrice(item) >= priceMin && discountedPrice(item) <= priceMax);
    if (query.trim()) {
      const search = query.trim().toLocaleLowerCase('es');
      list = list.filter((item) => `${item.nombre} ${item.descripcion || ''} ${item.marca || ''} ${item.categoria}`.toLocaleLowerCase('es').includes(search));
    }
    if (sort === 'price-low') list.sort((a, b) => discountedPrice(a) - discountedPrice(b));
    else if (sort === 'price-high') list.sort((a, b) => discountedPrice(b) - discountedPrice(a));
    else if (sort === 'name') list.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    else list.sort((a, b) => Number(b.id_articulo) - Number(a.id_articulo));
    return list;
  }, [scopedArticles, selectedCategories, selectedBrands, selectedSizes, priceBounds, priceMin, priceMax, priceRange, query, sort]);

  useEffect(() => { setCurrentPage(1); }, [query, selectedCategories, selectedBrands, selectedSizes, priceMin, priceMax, sort]);

  const pageCount = Math.max(1, Math.ceil(results.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, pageCount);
  const pageItems = results.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);
  const selectedTitle = category ? (isBicycleCatalog ? BIKE_CATEGORY_LABELS[category.slug] || category.label : category.label) : null;
  const heading = allCategories ? 'Catálogo completo' : family === 'bicycle' ? 'Bicicletas Disponibles' : family === 'accessory' ? 'Accesorios Disponibles' : selectedTitle || 'Catálogo BikeGo';
  const breadcrumbs = <div className="breadcrumbs"><Link to="/">Inicio</Link><span>/</span><span>{isBicycleCatalog ? 'Bicicletas' : scopeFamily === 'accessory' ? 'Accesorios' : 'Catálogo'}</span>{selectedTitle && <><span>/</span><span>{selectedTitle}</span></>}</div>;

  function toggleValue(value, current, setter) {
    setter(current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]);
  }
  function clearFilters() {
    setSearchInput('');
    setQuery('');
    setSelectedCategories([]);
    setSelectedBrands([]);
    setSelectedSizes([]);
    setPriceRange(null);
    setSort('recommended');
    setCurrentPage(1);
  }
  function setRangePart(part, value) {
    const next = { min: priceMin, max: priceMax, ...priceRange, [part]: Number(value) };
    if (next.min > next.max) next[part] = part === 'min' ? next.max : next.min;
    setPriceRange(next);
  }

  if (!allCategories && !family && !category) return <main className="page-width not-found"><p className="eyebrow purple">CATÁLOGO</p><h1>Categoría no encontrada</h1><Link to="/bicicletas">Ver bicicletas</Link></main>;

  return <main className="catalog-page bike-catalog-page">
    <div className="page-width catalog-shell">
      <div className="catalog-page-top">{breadcrumbs}<div className="catalog-heading-row"><div><p className="eyebrow purple">BIKEGO · {isBicycleCatalog ? 'BICICLETAS' : scopeFamily === 'accessory' ? 'ACCESORIOS' : 'CATÁLOGO'}</p><h1>{heading}</h1><p>{loading ? 'Consultando productos…' : `Mostrando ${results.length} ${results.length === 1 ? 'producto' : 'productos'}${scopedArticles.length ? ` de ${scopedArticles.length}` : ''}`}</p></div><label className="sort-control">Ordenar por<select aria-label="Ordenar productos" value={sort} onChange={(event) => setSort(event.target.value)}><option value="recommended">Recomendados</option><option value="price-low">Precio: menor a mayor</option><option value="price-high">Precio: mayor a menor</option><option value="name">Nombre: A a Z</option></select></label></div></div>

      <div className="catalog-filter-layout">
        <aside className="catalog-filters" aria-label="Filtros del catálogo">
          <div className="filters-header"><h2><SlidersHorizontal size={16} /> Filtros</h2><button type="button" onClick={clearFilters}>Limpiar todo</button></div>
          <section className="filter-section"><h3>Categorías</h3>{filterCategories.map((item) => {
            const label = isBicycleCatalog ? BIKE_CATEGORY_LABELS[item.slug] : item.label;
            const count = scopedArticles.filter((article) => article.categoria === item.slug).length;
            return <FilterCheckbox key={item.slug} label={label} count={count} checked={selectedCategories.includes(item.slug)} onChange={() => toggleValue(item.slug, selectedCategories, setSelectedCategories)} />;
          })}</section>

          <section className="filter-section"><h3>Rango de precio</h3><div className="price-range-values"><span>{formatCOP(priceMin)}</span><span>{formatCOP(priceMax)}</span></div><div className="price-range-sliders"><input aria-label="Precio mínimo" type="range" min={priceBounds.min} max={priceBounds.max || priceBounds.min} step={priceStep} value={priceMin} onChange={(event) => setRangePart('min', event.target.value)} disabled={priceBounds.max <= priceBounds.min} /><input aria-label="Precio máximo" type="range" min={priceBounds.min} max={priceBounds.max || priceBounds.min} step={priceStep} value={priceMax} onChange={(event) => setRangePart('max', event.target.value)} disabled={priceBounds.max <= priceBounds.min} /></div><div className="price-range-inputs"><label><span className="sr-only">Desde</span><input type="number" aria-label="Precio desde" value={priceMin} min={priceBounds.min} max={priceMax} step={priceStep} onChange={(event) => setRangePart('min', event.target.value)} /></label><span>—</span><label><span className="sr-only">Hasta</span><input type="number" aria-label="Precio hasta" value={priceMax} min={priceMin} max={priceBounds.max} step={priceStep} onChange={(event) => setRangePart('max', event.target.value)} /></label></div></section>

          <section className="filter-section"><h3>Marcas</h3>{brands.length ? brands.map((brand) => <FilterCheckbox key={brand} label={brand} count={scopedArticles.filter((item) => item.marca === brand).length} checked={selectedBrands.includes(brand)} onChange={() => toggleValue(brand, selectedBrands, setSelectedBrands)} />) : <p className="filter-empty">Las marcas aparecerán al cargar bicicletas.</p>}</section>

          <section className="filter-section filter-size-section"><h3>Tallas</h3>{sizes.length ? <div className="size-options">{sizes.map((size) => <button type="button" key={size} className={selectedSizes.includes(size) ? 'selected' : ''} aria-pressed={selectedSizes.includes(size)} onClick={() => toggleValue(size, selectedSizes, setSelectedSizes)}>{size}</button>)}</div> : <p className="filter-empty">No hay tallas registradas.</p>}</section>
          <button className="filter-reset-mobile" type="button" onClick={clearFilters}><RotateCcw size={14} /> Limpiar filtros</button>
        </aside>

        <section className="catalog-results-panel" aria-label="Productos disponibles">
          <div className="catalog-results-toolbar"><form className="search-field" role="search" aria-label="Buscar productos" onSubmit={(event) => { event.preventDefault(); setQuery(searchInput.trim()); setCurrentPage(1); }}><label className="sr-only" htmlFor="catalog-search">Buscar por nombre o descripción</label><input id="catalog-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Buscar por nombre o descripción" /><button type="submit" aria-label="Buscar productos"><Search size={16} /></button></form><span>{results.length} {results.length === 1 ? 'resultado' : 'resultados'}</span></div>
          {error ? <div className="notice notice-error">No fue posible cargar los artículos: {error}</div> : loading ? <div className="loading-line">Cargando productos…</div> : pageItems.length ? <>
            <div className="product-grid catalog-product-grid">{pageItems.map((article, index) => <ProductCard key={article.id_articulo} article={article} index={index} />)}</div>
            {pageCount > 1 && <nav className="catalog-pagination" aria-label="Paginación"><button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={safePage === 1}><ArrowLeft size={14} /> Anterior</button>{Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => <button type="button" key={page} className={page === safePage ? 'active' : ''} aria-current={page === safePage ? 'page' : undefined} onClick={() => setCurrentPage(page)}>{page}</button>)}<button type="button" onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))} disabled={safePage === pageCount}>Siguiente <ArrowRight size={14} /></button></nav>}
          </> : <div className="empty-catalog catalog-empty"><div className="empty-icon"><Bike size={23} /></div><h2>No se encontraron productos que coincidan con tu búsqueda</h2><p>Prueba con otras palabras o limpia los filtros para ver más productos.</p><button className="button button-primary" type="button" onClick={clearFilters}>Limpiar filtros</button></div>}
        </section>
      </div>
    </div>
  </main>;
}
