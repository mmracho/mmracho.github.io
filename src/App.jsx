import './App.css';
import Navi from './components/NavHeader.jsx';
import Footer from './components/Footer.jsx';
import Game from './components/Game.jsx';


function App() {
  return (
    <div className="App">
      <Navi />
      <Game />
      <Footer />
    </div>
  );
}

export default App;
