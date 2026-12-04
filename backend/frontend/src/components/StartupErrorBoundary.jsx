import { Component } from 'react';

export default class StartupErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('BikeGo: error al mostrar la aplicación:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main style={{ maxWidth: '38rem', margin: '12vh auto', padding: '2rem', font: '16px/1.6 system-ui, sans-serif', color: '#171135' }}>
        <h1>No se pudo mostrar BikeGo</h1>
        <p>Recarga la página. Si el problema continúa, abre F12 → Consola y copia el primer error rojo completo junto con el texto de la terminal de Vite.</p>
        <button type="button" onClick={() => window.location.reload()}>Recargar</button>
      </main>
    );
  }
}
