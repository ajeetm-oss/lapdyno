import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { PaddockApp } from './PaddockApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PaddockApp />
  </StrictMode>
);
