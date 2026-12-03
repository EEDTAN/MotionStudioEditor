import {createRoot} from 'react-dom/client';
import {App} from './ui/App';
import './styles.css';

// tanpa StrictMode: di mode pengembangan StrictMode menggambar setiap komponen dua kali, dan adegan film di preview
// terlalu berat untuk itu (menggeser timeline jadi tersendat)
createRoot(document.getElementById('root-app')!).render(<App />);
