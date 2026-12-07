"use strict";

const addressBar = document.querySelector("#address-search-bar");
const filterBtns = document.querySelectorAll(".primary-filter-btn");
const searchBtn = document.querySelector("#search-btn");
const currentLocationBtn = document.querySelector("#current-location-wrapper");

const locationsContainer = document.querySelector("#locations");
const closeContainer = document.querySelector(".close");
const minorFilterDisplay = document.querySelector(".minor-filters");
const LocationCardsDisplay = document.querySelector("#cards");
/*const cards = document.querySelector('.card');*/
const loadMore = document.querySelector("#load");

let primaryFilter;
let addressSrc;
let locationAddress;
let addressData;
let page = 1;
let filter = "";

let cnesList = [];
let coordsList = [];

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
  ["Especializado", "07"],
]);

const shiftCodes = new Map([
  ['01', 'Somente pela manhã'],
  ['02', 'Somente à tarde'],
  ['03', 'Manhã e tarde'],
  ['04', 'Manhã, tarde e noite'],
  ['05', 'Turnos intermitentes'],
  ['06', 'Atendimento 24h'],
  ['07', 'Somente à noite']
])

async function cepSearch() {
  locationAddress = addressBar.value;
  addressData = null;
  addressSrc = "";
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
        src = "brasilapi";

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
          src = "awesomeapi";
          data = await fetch(
            `https://cep.awesomeapi.com.br/json/${locationAddress}`,
          );
        } catch (err) {
          throw new Error("Serviço indisponível no momento!");
        }
        if (!data.ok) {
          throw new Error(
            "CEP não encontrado ou serviço indisponível no momento!",
          );
        }
      }
      addressData = await data.json();
      addressSrc = src;

      if (addressSrc === "brasilapi") {
        latStart = parseFloat(addressData?.location?.coordinates?.latitude);
        lngStart = parseFloat(addressData?.location?.coordinates?.longitude);
      } else {
        latStart = parseFloat(addressData?.lat);
        lngStart = parseFloat(addressData?.lng);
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
3. Pesquisar sobre serverless functions
4. Ver aulas sobre Promise para fazer requisição de 2 códigos em hospital e ubs (05, 07 e 01, 02)
7. Todos os estabelecimentos são guardados na lista. Carregar apenas de 10 em 10
8. Colocar 2 opções de rotas, carro e ônibus
*/
async function cnesSearch(page, filter) {
  /*const activeFilter = document.querySelector(
    ".primary-filter-active",
  ).textContent;*/
  /*const cityCode = addressData.ibge.city.slice(0, -1);*/
  const cityCode =
    addressSrc === "brasilapi"
      ? addressData.ibge.city.slice(0, -1)
      : addressData.city_ibge.slice(0, -1);

  /*const returnData = await fetch(
    `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(activeFilter)}&codigo_uf=${addressData.ibge.state}&limit=20&offset=${offset}`,
  );*/

  /*const returnData = await fetch(
    `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(activeFilter)}&codigo_municipio=${cityCode}&limit=20&pagina=${page}`,
  );*/

  const returnData = await fetch(
    `https://c2cf0452-datasus-proxy.gustavolobo-dsgn.workers.dev/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(filter)}&codigo_municipio=${cityCode}&limit=20&pagina=${page}`,
  );

  let data = await returnData.json();
  console.log("resposta do filtro", filter, cnesCodes.get(filter), data);
  data = data.estabelecimentos;
  /*console.log(data);*/
  data.forEach(async (local) => {
    const lat = parseFloat(local.latitude_estabelecimento_decimo_grau);
    const lng = parseFloat(local.longitude_estabelecimento_decimo_grau);

    if (!isNaN(lat) && !isNaN(lng)) {
      setMarkers(lat, lng, local.nome_fantasia);
    }
    
    if (local.codigo_motivo_desabilitacao_estabelecimento === null) {
      cnesList.push({ ...local, distancia_do_alvo: distance });
    }

    /*coordsList.push({nome: local.nome_fantasia, latitude: lat, longitude: lng});*/

    /*LocationCardsDisplay.insertAdjacentHTML(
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
    );*/
  });
  return data.length;
}

function displayCards() {
  cnesList.forEach((local, index) => {
    const lat = local.latitude_estabelecimento_decimo_grau;
    const lng = local.longitude_estabelecimento_decimo_grau;

    const mapsLink = `https://www.google.com/maps/dir/?api=1&origin=${latStart},${lngStart}&destination=${lat},${lng}&travelmode=driving`

    LocationCardsDisplay.insertAdjacentHTML(
      "beforeend",
      `
      <article class="card" id="${index}">
        <div class='card-info'>
          <h2>${local.nome_fantasia}</h2>
          <p>${local.endereco_estabelecimento}</p>
          <p>${local.bairro_estabelecimento} - ${addressData.state}</p>
          <p class='tags'>${shiftCodes.get(local.codigo_identificador_turno_atendimento)}</p>
        </div>
        <div class='route-info'>
          <a href="${mapsLink}" target="_blank" rel="noopener noreferrer">Rotas</a>
          <p>${local.distancia_do_alvo.toFixed(2)}km</p>
        </div>
      </article>
      `,
    );
    const lastCardDisplayed = LocationCardsDisplay.lastElementChild;
    lastCardDisplayed.addEventListener("click", () => {
      const coordIndex = parseInt(lastCardDisplayed.id);
      
      map.flyTo(
        [coordsList[coordIndex].latitude, coordsList[coordIndex].longitude],
        15,
        {
          duration: 0.5,
        },
      );
    });
  });
}

function organizeCards() {
  document.querySelector("#total-results").textContent = cnesList.length;

  cnesList.sort((a, b) => a.distancia_do_alvo - b.distancia_do_alvo);

  cnesList.forEach((local) => {
    coordsList.push({
      nome: local.nome_fantasia,
      latitude: parseFloat(local.latitude_estabelecimento_decimo_grau),
      longitude: parseFloat(local.longitude_estabelecimento_decimo_grau),
    });
  });
}

function setMinorFilters(filter) {
  const code = cnesCodes.get(filter);

  if (code === "05") {
    minorFilterDisplay.innerHTML = `
      <li><button id='minor-filter-active' class="minor-filter-btn">Geral</button></li>
      <li><button class="minor-filter-btn">Especializado</button></li>
    `;
  }

  const minorFilterBtns = document.querySelectorAll(".minor-filter-btn");

  minorFilterBtns.forEach((minorBtn) => {
    minorBtn.addEventListener("click", async (e) => {
      minorFilterBtns.forEach((btn) => {
        btn.removeAttribute("id");
        minorBtn.id = "minor-filter-active";
      });

      let active = document.getElementById("minor-filter-active").textContent;

      if (active === "Geral") {
        active = 'Hospitais';
        page = 1;
        LocationCardsDisplay.innerHTML = "";
        coordsList = [];
        cnesList = [];

        map.eachLayer((layer) => {
          if (layer instanceof L.Marker) {
            map.removeLayer(layer);
          }
        });

        let dataSize;

        do {
          dataSize = await cnesSearch(page, active);
          page++;

        } while (dataSize === 20 && page < 30);
        
        console.log("geral");
        console.log(cnesList);
        
        organizeCards();
        displayCards();
      } else if (active === "Especializado") {
        page = 1;
        LocationCardsDisplay.innerHTML = "";
        coordsList = [];
        cnesList = [];

        map.eachLayer((layer) => {
          if (layer instanceof L.Marker) {
            map.removeLayer(layer);
          }
        });
        
        let dataSize;

        do {
          dataSize = await cnesSearch(page, active);
          page++;

        } while (dataSize === 20 && page < 30);
        console.log("especializado");

        organizeCards();
        displayCards();
      }
    });
  });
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

  L.marker([lat, lng])
    .addTo(map)
    .bindPopup(`<b>${localName}</b><br>${distance}`);
}

addressBar.addEventListener("keyup", async () => {
  //Remove a seleção do botão de localização atual
  //Preciso melhorar depois
  if (currentLocationBtn.classList.contains("current-location-active")) {
    currentLocationBtn.classList.remove("current-location-active");
  }
  await cepSearch();

  if (primaryFilter && addressSrc) {
    searchBtn.disabled = false;
  } else {
    searchBtn.disabled = true;
  }
});

searchBtn.addEventListener("click", async () => {
  /*const primaryFilter = document.querySelector(".primary-filter-active");*/

  if (primaryFilter && addressSrc) {
    displayMap();

    setMinorFilters(primaryFilter.textContent);

    locationsContainer.classList.add("open");

    let dataSize;
    filter = document.querySelector(".primary-filter-active").textContent;

    do {
      dataSize = await cnesSearch(page, filter);
      page++;

    } while (dataSize === 20 && page < 30);
    
    organizeCards();

    displayCards();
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

        if (primaryFilter) searchBtn.disabled = false;
      },
      (error) => {},
    );
  }
  // Se o botão acabou de ser desativado, somente limpa a barra
  else {
    addressBar.value = "";
    addressSrc = null;
    searchBtn.disabled = true;
  }
});

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    console.log("click");
    const status = btn.classList.contains("primary-filter-active");

    filterBtns.forEach((btn) => {
      btn.classList.remove("primary-filter-active");
    });

    if (status) {
      primaryFilter = null;
      searchBtn.disabled = true;
    } else {
      if (addressSrc) searchBtn.disabled = false;
      btn.classList.add("primary-filter-active");
      primaryFilter = document.querySelector(".primary-filter-active");
    }
  });
});

//define o offset do botão de 'carregar mais'

closeContainer.addEventListener("click", () => {
  locationsContainer.classList.remove("open");
  LocationCardsDisplay.innerHTML = "";
  minorFilterDisplay.innerHTML = "";
  page = 1;
  filter = "";
  cnesList = [];
  coordsList = [];
  filterBtns.forEach((btn) => {
    btn.classList.remove("primary-filter-active");
  });
  primaryFilter = "";
  currentLocationBtn.classList.remove("current-location-active");
  addressBar.value = "";
  addressSrc = null;
  searchBtn.disabled = true;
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

// Checa a cada clique se as informações foram preenchidas
/*document.addEventListener('click', (e) => {
  if (primaryFilter && addressSrc) {
      searchBtn.disabled = false;
    } else {
      searchBtn.disabled = true;
  }
})*/
