# Rota Segura: Brasília (DF) → João Pessoa (PB)

App web para planejar e acompanhar uma viagem de van de cerca de 2.490 km entre Brasília e João Pessoa, feita em **3 ou 4 dias**, com foco em segurança: rodar o máximo possível com luz do dia, saber onde abastecer, onde almoçar, onde dormir e quais trechos evitar.

Funciona no celular e no computador, e depois de aberto uma vez pode ser usado sem internet (PWA).

## O que o app faz

- **Mapa da rota** com o traçado real das rodovias (OSRM). Ao tocar em um dia, o mapa dá zoom no trecho daquele dia, destaca a rota e mostra saída, chegada, pernoite e opções de almoço.
- **Saída ideal de cada dia**, calculada pelo nascer e pôr do sol na data da viagem, pela velocidade média e pelo tempo de paradas. Se o trecho não cabe na luz do dia, a saída é antecipada para que o escuro fique de madrugada e a chegada seja sempre até o pôr do sol.
- **Almoço**: pelo menos 3 opções de restaurante, lanchonete ou posto com lanchonete no trecho em que o relógio marca entre ~11h e 13h30.
- **Pernoite**: hotéis e pousadas avaliados em cada cidade de parada (notas do Google Maps), mais todas as hospedagens no caminho vindas do OpenStreetMap, agrupadas pela parada mais próxima.
- **Alertas**: trechos perigosos (por exemplo, o Trevo do Ibó, que deve ser cruzado só de dia), anéis viários, desvios e postos a evitar, além de um checklist de preparação.
- **Gastos**: registro de abastecimentos, consumo real e custo estimado da viagem, com backup em JSON.
- **Modo claro e escuro**, visual inspirado no Google Maps.

## Modo viagem (GPS)

Toque em **Iniciar viagem** no mapa. O app acompanha a posição do aparelho e mostra:

- se vocês estão no tempo certo, adiantados ou atrasados em relação ao plano, e a previsão de chegada;
- se chegam antes do pôr do sol e se cumprem os limites do dia ("se passar de tal hora, durmam lá");
- os próximos postos, restaurantes, hospedagens e alertas, com distância e horário previsto;
- aviso ao chegar a 10 km de um ponto de atenção ou perigo, e aviso de fora da rota.

Se dormirem em outro lugar, abram o dia em **Roteiro → Dormir em outro lugar** (ou **Vamos dormir por aqui hoje**, na viagem ao vivo): os dias seguintes são refeitos dali, com postos, almoço e pousadas. Funciona sem internet.

Se os horários mudarem, **Refazer o plano a partir daqui** recalcula as previsões; os limites e o pôr do sol continuam valendo.

O app não envia a localização. As imagens do mapa da região na tela são baixadas do OpenStreetMap ou da Esri. O GPS só funciona com o app aberto em `https` (ou `localhost`) e com a tela acesa.

## Instalar no celular ou tablet

Abra o endereço publicado e use **Instalar** (Android/Chrome) ou **Compartilhar → Adicionar à Tela de Início** (iPhone/iPad, no Safari). Abra o app uma vez com internet antes de viajar, para guardar o traçado das rodovias.

A publicação é feita pelo GitHub Pages a cada envio para o `main` (`.github/workflows/pages.yml`).

## Roteiro

O app abre no plano de 4 dias, feito só com luz do dia, e oferece também o de 3 dias. As partidas abaixo são as recomendadas para o fim de dezembro, a 70 km/h com 1h15 de paradas; o app recalcula para a data e o ritmo escolhidos, e a pessoa pode definir a própria hora de partida em cada dia.

**3 dias** (dias longos, com estrada no escuro de madrugada para cumprir os horários-limite)

| Dia | Trecho | Distância | Partida |
|---|---|---|---|
| 1 | Samambaia (DF) → Ibotirama (BA) | ~835 km | 04h45 |
| 2 | Ibotirama (BA) → Petrolina (PE) | ~885 km | 03h30 |
| 3 | Petrolina (PE) → João Pessoa (PB) | ~830 km | 04h25 |

**4 dias** (mais tranquilo, só com luz do dia): Santa Maria da Vitória, Morro do Chapéu e Salgueiro como pernoites, com 580 a 690 km por dia.

## Como rodar

```bash
npm install
npm run dev      # desenvolvimento; use `npm run dev -- --host` para abrir no celular na mesma rede
npm test         # plano, viagem ao vivo e proteção dos dados
npm run build    # produção, em dist/
```

### Atualizar restaurantes e hospedagens do OpenStreetMap

```bash
node scripts/fetch-osm.mjs
```

O script pega o traçado de cada dia, consulta o OpenStreetMap (Overpass) ao longo da estrada e grava `src/data/osmPlaces.json`. Os servidores públicos do Overpass costumam ficar sobrecarregados: cada consulta que dá certo fica em cache (`scripts/.cache/`), então basta rodar de novo até o script não avisar que faltam consultas.

## Estrutura

- `src/data/routeData.ts`: dias, pontos da rota, alertas e paradas (itens com `approx: true` têm posição aproximada).
- `src/data/lodging.ts`: hospedagens avaliadas por cidade (retrato do Google Maps em 4/12/2026).
- `src/data/osmPlaces.json`: restaurantes e hospedagens do OpenStreetMap ao longo da rota (gerado pelo script).
- `src/lib/timing.ts`: nascer/pôr do sol e saída ideal; `src/lib/lunch.ts`: opções de almoço; `src/lib/osrm.ts`: traçado das rodovias.
- `src/lib/trip.ts`: progresso pelo GPS contra o plano; `src/lib/geo.ts`: GPS, tela acesa e relógio.
- `src/components/`: mapa, roteiro, pousadas, alertas e gastos.

## Segurança dos dados

- Tudo fica no aparelho (`localStorage`), sem conta e sem servidor próprio. Em **Gastos → Privacidade e dados** dá para apagar tudo.
- O que vem do armazenamento, de um backup ou do servidor de rotas é conferido antes de usar; dado inválido é descartado.
- A versão publicada tem uma Content Security Policy: só roda o próprio código e só fala com os servidores do mapa e do traçado.

## Tecnologias

React 19, TypeScript, Vite, Tailwind CSS 4, Leaflet / React Leaflet. Mapas do OpenStreetMap e imagens de satélite da Esri; traçado pelo OSRM.

## Aviso

Distâncias, horários, preços, pedágios e dados de estabelecimentos são estimativas ou vêm de fontes abertas e podem estar desatualizados. Confirme antes de viajar e respeite a sinalização. Os mapas de fundo não ficam salvos offline: baixe mapas offline no celular.

Dados de lugares © colaboradores do OpenStreetMap (ODbL).
