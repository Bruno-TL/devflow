// Config de exemplo compartilhada pelos testes (home = /h).
export const CFG = {
  version: 1,
  projects: [
    { name: 'magento', path: '/h/Sites/Docker/src', stack: 'magento2' },
    { name: 'sousales-frontend', path: '/h/s/d/front/SouSales_frontend', stack: 'vue3', claudeMd: true },
    { name: 'sousales-backend', path: '/h/s/d/back/SouSales_backend/', stack: 'laravel12' },
    { name: 'calculadora', path: '/h/new-store' },
  ],
  links: [
    { from: 'sousales-frontend', to: 'sousales-backend', via: 'url', detail: 'VITE_API_URL=http://localhost:8000/api' },
    { from: 'sousales-backend', to: 'magento', via: 'docker', detail: 'rede sousales_net' },
    { from: 'sousales-frontend', to: 'fantasma', via: 'url', detail: 'x' },
  ],
}
