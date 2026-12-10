import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Search, UserCheck, UserX } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { cambiarEstadoUsuario, cambiarRolUsuario, getUsuarios } from '../services/usuarios.service';

const ROLES = [{ value: 'cliente', label: 'Cliente' }, { value: 'administrador', label: 'Administrador' }];
const roleLabel = (rol) => ROLES.find((item) => item.value === rol)?.label || rol;
const SELF_CHANGE_ERROR = 'No puede modificar el estado o rol';

export default function AdminUsersPanel() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    try { setUsers(await getUsuarios()); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const keyOf = (item) => `${item.tipo_usuario}:${item.id}`;
  const isSelf = (item) => String(item.correo).toLowerCase() === String(currentUser?.email || currentUser?.correo || '').toLowerCase();

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return users.filter((item) => {
      const matchesText = !text || item.nombre.toLowerCase().includes(text) || item.correo.toLowerCase().includes(text);
      const matchesRole = roleFilter === 'todos' || item.rol === roleFilter;
      const matchesStatus = statusFilter === 'todos' || (Number(item.activo) === 1 ? 'activo' : 'inactivo') === statusFilter;
      return matchesText && matchesRole && matchesStatus;
    });
  }, [users, query, roleFilter, statusFilter]);

  async function run(item, action, success) {
    setBusyKey(keyOf(item)); setError(''); setNotice('');
    try { await action(); await load(); setNotice(success); }
    catch (err) { setError(err.message); }
    finally { setBusyKey(''); }
  }

  function rejectSelfChange(item) {
    if (!isSelf(item)) return false;
    setError(SELF_CHANGE_ERROR); setNotice('');
    return true;
  }

  function changeRole(item, rol) {
    if (rejectSelfChange(item)) return;
    if (rol === item.rol) return;
    const question = rol === 'administrador'
      ? `¿Dar permisos de administrador a ${item.nombre} (${item.correo})? Podrá gestionar artículos, pedidos y usuarios. Con su misma contraseña entrará siempre como administrador.`
      : `¿Quitar los permisos de administrador a ${item.nombre}? Su sesión de administrador se cerrará de inmediato y conservará su cuenta de cliente.`;
    if (!window.confirm(question)) return;
    run(item, () => cambiarRolUsuario(item.tipo_usuario, item.id, rol), `Rol de ${item.nombre} actualizado a ${roleLabel(rol)}.`);
  }

  function toggleStatus(item) {
    if (rejectSelfChange(item)) return;
    const isActive = Number(item.activo) === 1;
    const question = isActive
      ? `¿Inactivar la cuenta de ${item.nombre}? No podrá iniciar sesión, pero su historial de compras y registros se conservan.`
      : `¿Activar la cuenta de ${item.nombre}? Podrá volver a iniciar sesión.`;
    if (!window.confirm(question)) return;
    run(item, () => cambiarEstadoUsuario(item.tipo_usuario, item.id, !isActive), isActive ? `Cuenta de ${item.nombre} inactivada.` : `Cuenta de ${item.nombre} activada.`);
  }

  return <section className="admin-users">
    <div className="admin-panel-heading"><div><p className="eyebrow purple">ACCESO</p><h2>{users.length} usuarios · {users.filter((item) => Number(item.activo) === 1).length} activos</h2></div>
      <div className="admin-users-tools">
        <label className="admin-search"><Search size={15} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre o correo" aria-label="Buscar usuarios" /></label>
        <label className="admin-user-filter">Rol<select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filtrar usuarios por rol">
          <option value="todos">Todos</option>{ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
        </select></label>
        <label className="admin-user-filter">Estado<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar usuarios por estado">
          <option value="todos">Todos</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option>
        </select></label>
      </div>
    </div>
    {error && <div className="notice notice-error" role="alert"><AlertCircle size={17} />{error}</div>}{notice && <div className="notice notice-success" role="status" aria-live="polite">{notice}</div>}
    {loading ? <div className="loading-line">Cargando usuarios…</div> : visible.length ? <div className="admin-users-table" role="table" aria-label="Usuarios registrados">
      <div className="admin-users-row admin-users-head" role="row"><span role="columnheader">Nombre</span><span role="columnheader">Correo</span><span role="columnheader">Rol</span><span role="columnheader">Estado</span><span role="columnheader">Acción</span></div>
      {visible.map((item) => {
        const self = isSelf(item); const active = Number(item.activo) === 1; const busy = busyKey === keyOf(item);
        return <div className={`admin-users-row${active ? '' : ' is-inactive'}`} role="row" key={keyOf(item)}>
          <b role="cell">{item.nombre}{self && <small className="self-tag"> (tú)</small>}</b>
          <span role="cell" className="admin-users-mail">{item.correo}</span>
          <span role="cell"><select value={item.rol} disabled={busy} aria-disabled={self || busy} onChange={(e) => changeRole(item, e.target.value)} aria-label={`Rol de ${item.nombre}`} title={self ? SELF_CHANGE_ERROR : undefined}>{ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></span>
          <span role="cell"><span className={`status-pill ${active ? 'status-activo' : 'status-inactivo'}`}>{active ? 'Activo' : 'Inactivo'}</span></span>
          <span role="cell"><button type="button" className={`icon-button admin-user-toggle${active ? ' danger' : ''}`} disabled={busy} aria-disabled={self || busy} onClick={() => toggleStatus(item)} aria-label={`${active ? 'Inactivar' : 'Activar'} cuenta de ${item.nombre}`} title={self ? SELF_CHANGE_ERROR : active ? 'Inactivar' : 'Activar'}>{active ? <UserX size={16} /> : <UserCheck size={16} />}</button></span>
        </div>;
      })}
    </div> : <div className="empty-small">{users.length ? 'Ningún usuario coincide con la búsqueda o los filtros.' : 'Aún no hay usuarios registrados.'}</div>}
  </section>;
}
