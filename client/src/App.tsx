import { Component, useEffect, type ReactNode } from 'react';
import { GameView } from './components/GameView';
import { Backdrop, Characters, Create, Title } from './components/Menus';
import { TooltipLayer } from './components/Tooltip';
import { useGame } from './stores/game';
import { useSettings } from './stores/settings';

class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() { return this.state.error ? <main className="title"><h2>The veil tore</h2><p>{this.state.error.message}</p><button className="btn big gold" onClick={() => location.reload()}>Reload</button></main> : this.props.children; }
}
export function App() {
  const screen = useGame((s) => s.screen), scale = useSettings((s) => s.uiScale); useEffect(() => { document.documentElement.style.setProperty('--ui', String(scale)); }, [scale]); const game = screen === 'loading' || screen === 'playing';
  return <Guard>{game ? <GameView /> : <><Backdrop />{screen === 'title' ? <Title /> : screen === 'characters' ? <Characters /> : <Create />}</>}<TooltipLayer /></Guard>;
}
