// Config de exemplo compartilhada pelos testes (home = /h).
export const CFG = {
  version: 1,
  projects: [
    { name: 'ecommerce', path: '/h/ecommerce/src', stack: 'magento2' },
    { name: 'loja-frontend', path: '/h/loja/front', stack: 'vue3', claudeMd: true },
    { name: 'loja-backend', path: '/h/loja/back/', stack: 'laravel12' },
    { name: 'calculadora', path: '/h/calculadora' },
  ],
  links: [
    { from: 'loja-frontend', to: 'loja-backend', via: 'url', detail: 'VITE_API_URL=http://localhost:8000/api' },
    { from: 'loja-backend', to: 'ecommerce', via: 'docker', detail: 'rede loja_net' },
    { from: 'loja-frontend', to: 'fantasma', via: 'url', detail: 'x' },
  ],
}
