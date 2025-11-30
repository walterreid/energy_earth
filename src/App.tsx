import { GameStateProvider } from './context/GameStateContext';
import MainMenu from './components/menus/MainMenu';

function App() {
  return (
    <GameStateProvider>
      <MainMenu />
    </GameStateProvider>
  );
}

export default App;

