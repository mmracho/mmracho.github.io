import './App.css';
import Navi from './components/NavHeader.jsx';
import Footer from './components/Footer.jsx';
import Game from './components/Game.jsx';


function App() {
  return (
    <div className="App">
      <div><Navi /></div>
      <div className='bodyGame'><Game /></div>
      <div><Footer /></div>
      
    </div>
  );
}

export default App;
