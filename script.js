"use strict";

const addressBar = document.querySelector("#address-search-bar");
const filterBtns = document.querySelectorAll(".primary-filter-btn");
const searchBtn = document.querySelector("#search-btn");

const locationsContainer = document.querySelector("#locations");
const closeContainer = document.querySelector(".close");
const LocationCardsDisplay = document.querySelector("#location-cards-display");
const loadMore = document.querySelector("#load");

let addressType;
let locationAddress;
let addressData;
let page = 0;

let map;
let pontoOrigem;

let distance;

const cnesCodes = new Map([
  ["UBS", "02"],
  ["CAPS", "70"],
  ["UPA", "73"],
]);

async function cepSearch() {
  let data = await fetch(
    `https://brasilapi.com.br/api/cep/v2/${locationAddress}`,
    { mode: "cors" },
  );

  if (!data.ok) {
    
    if (data.status === 404) {
      throw new Error("Serviços de busca estão indisponíveis no momento!");
    } else {
      throw new Error("CEP não encontrado.");
    }
    
  }

  data = await data.json();

  return data;
}

/* CORS Bloqueado! Arrumei com uma extensão,
mas tem que criar um servidor local pra fazer a requisição
antes de publicar. A API bloqueia requisições feitas diretamente pelo frontend*/
async function hospitalSearch(uf, offset) {
  console.log(uf);
  const returnDataH = await fetch(
    `https://apidadosabertos.saude.gov.br/assistencia-a-saude/hospitais-e-leitos?uf=${uf}&limit=10&offset=${offset}`,
    { mode: "cors" },
  );

  let hData = await returnDataH.json();
  hData = hData.hospitais_leitos;
  console.log(hData);

  if (!(addressData.state === "DF")) {
    console.log("entrei");
    const city = addressData.city
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    hData = hData.filter((hospital) => {
      return (
        city.toLowerCase() ===
        hospital.nome_do_municipio_onde_fica_o_hospital.toLowerCase()
      );
    });

    if (hData.length === 0) {
      page++;
      return hospitalSearch(addressData.state, page);
    }
  }

  console.log(hData);
  hData.forEach((hospital) => {
    console.log("ok");

    let nature = hospital.descricao_da_natureza_juridica_do_hosptial;
    nature = nature.slice(nature.indexOf("_") + 1);

    let type = hospital.descricao_do_tipo_da_unidade;
    type = type.slice(type.indexOf(" ") + 1);

    LocationCardsDisplay.insertAdjacentHTML(
      "beforeend",
      `
      <article class="card">
        <div class='card-info'>
          <h2>${hospital.nome_do_hospital}</h2>
          <p>${hospital.nome_da_razao_social_do_hospital}<p>
          <p>${hospital.nome_do_municipio_onde_fica_o_hospital} - ${uf}</p>
          <div class='tags'>
            <p>${type}</p>
            <p>${nature}</p>
          </div>
        </div>
        <div class='route-info'>
          <a href="#">Rotas</a>
          <p>000m</p>
        </div>
      </article>
    `,
    );
  });
  console.log("saiu");
}

async function cnesSearch(offset) {
  const activeFilter = document.querySelector(".primary-filter-active");
  const cityCode = addressData.ibge.city.slice(0, -1);

  const returnData = await fetch(
    `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(activeFilter.textContent)}&codigo_uf=${addressData.ibge.state}&limit=20&offset=${offset}`,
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
          <p>${local.endereco_estabelecimento}<p>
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

function displayMap() {
  
  const latStart = parseFloat(addressData.location.coordinates.latitude);
  const lngStart = parseFloat(addressData.location.coordinates.longitude);

  const coordsOrigem = [latStart, lngStart]; // Exemplo: Brasília
   
  pontoOrigem = L.latLng(coordsOrigem);
  
  if (map) {
    map.remove();
  }

  map = L.map("map").setView(coordsOrigem, 12);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap",
  }).addTo(map);

  /* 
  L.circleMarker(coordsOrigem, {
    color: "red",
    fillColor: "#f03",
    fillOpacity: 0.8,
    radius: 8,
  })
    .addTo(map)
    .bindPopup("<b>Ponto de Origem</b>");
  */
}

function setMarkers(lat, lng, localName) {
  const coordsLocal = L.latLng(lat, lng);

  distance = pontoOrigem.distanceTo(coordsLocal) / 1000;
  console.log(distance);

  L.marker([lat, lng])
    .addTo(map)
    .bindPopup(
      `<b>${localName}</b><br>${distance}`,
    );
}

addressBar.addEventListener("change", async () => {
  //console.log('change');

  // Verificar localização
  locationAddress = addressBar.value;

  // Verifica se é um CEP
  if (/[0-9]/.test(locationAddress[0])) {
    const activeError = document.querySelector("#mensagem-erro");

    // Valida o CEP
    try {
      //console.log('ok');
      locationAddress = locationAddress.replace(/\D/g, "");

      if (locationAddress.length !== 8) throw new Error("Cep inválido!");

      if (activeError) {
        activeError.remove();
        addressBar.style.borderColor = "var(--cor-destaque)";
      }

      addressType = "CEP";
      addressData = await cepSearch();
    } catch (err) {
      if (!activeError) {
        const error = document.createElement("p");

        error.id = "mensagem-erro";
        error.innerText = err.message;
        error.style.color = "var(--cor-alerta)";
        addressBar.style.borderColor = "var(--cor-alerta)";

        addressBar.after(error);
      }
    }
  } else {
  }
});

searchBtn.addEventListener("click", () => {
  const primaryFilter = document.querySelector(".primary-filter-active");

  if (primaryFilter && addressType) {
    displayMap();

    if (primaryFilter.textContent === "Hospitais") {
      hospitalSearch(addressData.state, page);
    } else {
      cnesSearch(page);
    }

    locationsContainer.classList.add("open");

  } else {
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
  page = 0;
});

/* Ele continua carregando quando acaba as listas, pois a API funciona em 'circulos'.
Preciso arrumar um jeito de parar de carregar assim que ele voltar ao primeiro da lista*/
loadMore.addEventListener("click", async () => {
  const primaryFilter = document.querySelector(".primary-filter-active");

  if (primaryFilter.textContent === "Hospitais") {
    loadMore.textContent = "Carregando...";
    page++;
    await hospitalSearch(addressData.state, page);
    loadMore.textContent = "Carregar mais";
  } else {
    loadMore.textContent = "Carregando...";
    page++;
    await cnesSearch(page);
    loadMore.textContent = "Carregar mais";
  }
});
