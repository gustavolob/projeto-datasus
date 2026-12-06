"use strict";

const addressBar = document.querySelector("#address-search-bar");
const filterBtns = document.querySelectorAll(".primary-filter-btn");
const searchBtn = document.querySelector("#search-btn");
const currentLocationBtn = document.querySelector("#current-location-wrapper");

const locationsContainer = document.querySelector("#locations");
const closeContainer = document.querySelector(".close");
const minorFilterBtns = document.querySelector(".minor-filters");
const LocationCardsDisplay = document.querySelector("#cards");
const loadMore = document.querySelector("#load");

let addressSrc;
let locationAddress;
let addressData;
let page = 1;

let latStart;
let lngStart;
let map;
let pontoOrigem;

let distance;

const cnesCodes = new Map([
  ["UBS", "02"],
  ["CAPS", "70"],
  ["UPA", "73"],
  ["Hospitais", "05"],
]);

async function cepSearch() {
  locationAddress = addressBar.value;
  addressData = null;
  addressSrc = '';
  let data;
  let src;

  document.querySelector("#mensagem-erro")?.remove();
  addressBar.style.borderColor = "var(--cor-destaque)";

  // Verifica se é um CEP
  if (/[0-9]/.test(locationAddress[0])) {
    const activeError = document.querySelector("#mensagem-erro");

    // Valida o CEP
    try {
      //console.log('ok');
      locationAddress = locationAddress.replace(/\D/g, "");

      if (locationAddress.length !== 8) throw new Error("Cep inválido!");
      
      //tenta pelo brasilapi
      try {
        src = 'brasilapi';
      
        data = await fetch(
          `https://brasilapi.com.br/api/cep/v2/${locationAddress}`,
          { mode: "cors" },
        );

        if (!data.ok) {
          throw new Error();
          /*throw new Error("Serviços de busca estão indisponíveis no momento!");*/
          //Tentar por awesomeAPI
        }
      } catch (err) {
        try {
          src = 'awesomeapi';
          data = await fetch(`https://cep.awesomeapi.com.br/json/${locationAddress}`);
        } catch (err) {
          throw new Error('Serviço indisponível no momento!')
        }
        if (!data.ok) {
          throw new Error ("CEP não encontrado ou serviço indisponível no momento!")
        }
      }
      addressData =  await data.json();
      addressSrc = src;

      if(addressSrc === 'brasilapi') {
        latStart = parseFloat(addressData?.location?.coordinates?.latitude);
        lngStart = parseFloat(addressData?.location?.coordinates?.longitude);
      } else {
        latStart = parseFloat(addressData?.lat);
        lngStart = parseFloat(addressData?.lng)
      }

    } catch (err) {
      const error = document.createElement("p");

      error.id = "mensagem-erro";
      error.innerText = err.message;
      error.style.color = "var(--cor-alerta)";
      addressBar.style.borderColor = "var(--cor-alerta)";

      document.querySelector("#location-input-container").after(error);
    }
  }
}

/* CORS Bloqueado! Arrumei com uma extensão,
mas tem que criar um servidor local pra fazer a requisição
antes de publicar. A API bloqueia requisições feitas diretamente pelo frontend
*/

/* Ideias:
1. adicionar os códigos 01, 02, 15 e 71 para ubs
2. adicionar os filtros de geral e especializado em hospitais
3. Pesquisar sobre serverless functions
4. Ver aulas sobre Promise para fazer requisição de 2 códigos em hospital e ubs (05, 07 e 01, 02)
5. Ativar botão de procurar somente com todas as informações preenchidas
6. Remover os filtros
7. Tentar deixar o programa procurando todos oos estabelecimentos de fundo, e a localos em listas
Os estabelecimentos aparecem conforme o usuário rola o container para baixo. Mais fácil de poder ordenar por distância depois
*/
async function cnesSearch(page) {
  const activeFilter = document.querySelector(
    ".primary-filter-active",
  ).textContent;
  /*const cityCode = addressData.ibge.city.slice(0, -1);*/
  const cityCode = addressSrc === 'brasilapi' ?
  addressData.ibge.city.slice(0, -1) :
  addressData.city_ibge.slice(0, -1);

  /*const returnData = await fetch(
    `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(activeFilter)}&codigo_uf=${addressData.ibge.state}&limit=20&offset=${offset}`,
  );*/

  const returnData = await fetch(
    `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(activeFilter)}&codigo_municipio=${cityCode}&limit=20&pagina=${page}`,
  );

  let data = await returnData.json();
  data = data.estabelecimentos;
  console.log(data);

  data.forEach(async (local) => {
    const lat = parseFloat(local.latitude_estabelecimento_decimo_grau);
    const lng = parseFloat(local.longitude_estabelecimento_decimo_grau);

    if (!isNaN(lat) && !isNaN(lng)) {
      setMarkers(lat, lng, local.nome_fantasia);
    }

    LocationCardsDisplay.insertAdjacentHTML(
      "beforeend",
      `
      <article class="card">
        <div class='card-info'>
          <h2>${local.nome_fantasia}</h2>
          <p>${local.endereco_estabelecimento}</p>
          <p>${local.bairro_estabelecimento} - ${addressData.state}</p>
        </div>
        <div class='route-info'>
          <a href="#">Rotas</a>
          <p>${distance.toFixed(2)}km</p>
        </div>
      </article>
    `,
    );
  });
}

function setMinorFilters(filter) {
  const code = cnesCodes.get(filter);

  if (code === "05") {
    minorFilterBtns.innerHTML = `
      <li><button>Geral</button></li>
      <li><button>Especializado</button></li>
    `;
  }
}

function displayMap() {
  /*
  const latStart = parseFloat(addressData.location.coordinates.latitude);
  const lngStart = parseFloat(addressData.location.coordinates.longitude);
  */

  const coordsOrigem = [latStart, lngStart]; // Exemplo: Brasília

  pontoOrigem = L.latLng(coordsOrigem);

  if (map) {
    map.remove();
  }

  map = L.map("map").setView(coordsOrigem, 12);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap",
  }).addTo(map);

  L.circleMarker(coordsOrigem, {
    color: "red",
    fillColor: "#f03",
    fillOpacity: 0.8,
    radius: 8,
  })
    .addTo(map)
    .bindPopup("<b>Ponto de Origem</b>");
}

function setMarkers(lat, lng, localName) {
  const coordsLocal = L.latLng(lat, lng);

  distance = pontoOrigem.distanceTo(coordsLocal) / 1000;
  console.log(distance);

  L.marker([lat, lng])
    .addTo(map)
    .bindPopup(`<b>${localName}</b><br>${distance}`);
}

addressBar.addEventListener("change", async () => {
  //Remove a seleção do botão de localização atual
  //Preciso melhorar depois
  if (currentLocationBtn.classList.contains('current-location-active')) {
    currentLocationBtn.classList.remove('current-location-active')
  }
  cepSearch();
});

searchBtn.addEventListener("click", () => {
  const primaryFilter = document.querySelector(".primary-filter-active");

  if (primaryFilter && addressSrc) {
    displayMap();

    setMinorFilters(primaryFilter.textContent);

    cnesSearch(page);

    locationsContainer.classList.add("open");
  } else {
  }
});

currentLocationBtn.addEventListener("click", async () => {
  currentLocationBtn.classList.toggle("current-location-active");

  let currentLat;
  let currentLng;

  // Se o botão foi ativado agora, limpa a barra e preenche com Cep atual
  if (currentLocationBtn.classList.contains("current-location-active")) {
    addressBar.value = "";

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        currentLat = pos.coords.latitude;
        currentLng = pos.coords.longitude;

        if (currentLat && currentLng) {
          const result = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${currentLat}&lon=${currentLng}&accept-language=pt-BR`,
          );

          const currentLocationData = await result.json();

          addressBar.value = currentLocationData.address.postcode;

          cepSearch();
        }
      },
      (error) => {},
    );
  }
  // Se o botão acabou de ser desativado, somente limpa a barra
  else {
    addressBar.value = "";
  }
});

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    console.log("click");

    filterBtns.forEach((btn) => {
      btn.classList.remove("primary-filter-active");
    });

    btn.classList.add("primary-filter-active");
  });
});

//define o offset do botão de 'carregar mais'

closeContainer.addEventListener("click", () => {
  locationsContainer.classList.remove("open");
  LocationCardsDisplay.innerHTML = "";
  minorFilterBtns.innerHTML = "";
  page = 1;
});

/* Ele continua carregando quando acaba as listas, pois a API funciona em 'circulos'.
Preciso arrumar um jeito de parar de carregar assim que ele voltar ao primeiro da lista*/
loadMore.addEventListener("click", async () => {
  const primaryFilter = document.querySelector(".primary-filter-active");

  loadMore.textContent = "Carregando...";
  page++;

  await cnesSearch(page);
  loadMore.textContent = "Carregar mais";
});
