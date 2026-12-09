"use strict";

const addressBar = document.querySelector("#address-search-bar");
const filterBtns = document.querySelectorAll(".primary-filter-btn");
const searchBtn = document.querySelector("#search-btn");
const currentLocationBtn = document.querySelector("#current-location-wrapper");

const locationsContainer = document.querySelector("#locations");
const closeContainer = document.querySelector(".close");
const typeFilterDisplay = document.querySelector(".type-filters");
const shiftFilterDisplay = document.querySelector(".shift-filters");
const resultsCT = document.querySelector("#total-results");
const LocationCardsDisplay = document.querySelector("#cards");
/*const cards = document.querySelector('.card');*/
const loadMore = document.querySelector("#load");

let primaryFilter;
let addressSrc;
let locationAddress;
let addressData;
let page = 1;
let filter = "";
let shiftSet = new Set([]);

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
  ["01", "Somente pela manhã"],
  ["02", "Somente à tarde"],
  ["03", "Manhã e tarde"],
  ["04", "Manhã, tarde e noite"],
  ["05", "Turnos intermitentes"],
  ["06", "Atendimento 24h"],
  ["07", "Somente à noite"],
]);

const icons = {
  clock:
    '<svg class="generated" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="20px" width="20px" fill="#e3e3e3"><path d="M15.3,16.7l1.4-1.4L13,11.6V7H11v5.4l4.3,4.3ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Zm0-10Zm0,8q3.33,0 5.66-2.34T20,12q0-3.33-2.34-5.66T12,4Q8.68,4 6.34,6.34T4,12t2.34,5.66T12,20Z"/></svg>',
  vehicle:
    '<svg class="white generated" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#e3e3e3"><path d="M7.5,16.5l7-2l2-7l-7,2l-2,7Zm4.5-3q-0.63,0-1.06-0.44T10.5,12t0.44-1.06T12,10.5t1.06,0.44T13.5,12t-0.44,1.06T12,13.5ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Zm0-2q3.33,0 5.66-2.34T20,12q0-3.33-2.34-5.66T12,4Q8.68,4 6.34,6.34T4,12t2.34,5.66T12,20Zm0-8Z"/></svg>',
};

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

      //tenta pelo awesomeapi
      try {
        src = "awesomeapi";

        data = await fetch(
          `https://cep.awesomeapi.com.br/json/${locationAddress}`,
        );

        if (!data.ok) {
          throw new Error();
        }
      } catch (err) {
        try {
          //Tentar por brasilAPI
          src = "brasilapi";

          data = await fetch(
            `https://brasilapi.com.br/api/cep/v2/${locationAddress}`,
            { mode: "cors" },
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

      document.querySelector("#location-input-container").after(error);
    }
  }
}
/* Ideias:
1. adicionar os códigos 01, 02 para ubs
2. Ver aulas sobre Promise para fazer requisição de 2 códigos em hospital e ubs (05, 07 e 01, 02)
3. Todos os estabelecimentos são guardados na lista. Carregar apenas de 10 em 10
4. Colocar 2 opções de rotas, carro e ônibus
5. Arrumar fundo do svg e botões que aparecem cinza no celular e outros computadortes
6. Melhorar responsividade
7. Reduzir o raio da busca talvez?
8. Refazer o set ao trocar para especializado
*/
async function cnesSearch(page, filter) {
  resultsCT.textContent = 0;

  const cityCode =
    addressSrc === "brasilapi"
      ? addressData.ibge.city.slice(0, -1)
      : addressData.city_ibge.slice(0, -1);

  const returnData = await fetch(
    `https://datasus-proxy.gustavolobo-dsgn.workers.dev/cnes/estabelecimentos?codigo_tipo_unidade=${cnesCodes.get(filter)}&codigo_municipio=${cityCode}&limit=20&pagina=${page}`,
  );

  let data = await returnData.json();
  console.log("resposta do filtro", filter, cnesCodes.get(filter), data);
  data = data.estabelecimentos;

  data.forEach(async (local) => {
    if (local.codigo_motivo_desabilitacao_estabelecimento === null) {
      const lat = parseFloat(local.latitude_estabelecimento_decimo_grau);
      const lng = parseFloat(local.longitude_estabelecimento_decimo_grau);

      //Verifica se tem lat e lng e aplica o marcador
      if (!isNaN(lat) && !isNaN(lng)) {
        setMarkers(lat, lng, local.nome_fantasia);
      }

      // adiciona distancia aos parametros do objeto
      cnesList.push({ ...local, distancia_do_alvo: distance });

      //adiciona na lista os turnos existentes para criar o filtro depois
      if (!shiftSet.has(local.codigo_identificador_turno_atendimento)) {
        shiftSet.add(local.codigo_identificador_turno_atendimento);
      }
    }
  });
  return data.length;
}

function displayCards(localList = cnesList, coords = coordsList) {
  LocationCardsDisplay.innerHTML = "";

  localList.forEach((local, index) => {
    const lat = local.latitude_estabelecimento_decimo_grau;
    const lng = local.longitude_estabelecimento_decimo_grau;

    const mapsLink = `https://www.google.com/maps/dir/?api=1&origin=${latStart},${lngStart}&destination=${lat},${lng}&travelmode=driving`;

    LocationCardsDisplay.insertAdjacentHTML(
      "beforeend",
      `
      <article class="card" id="${index}">
        <div class='card-info'>
          <h2>${local.nome_fantasia}</h2>
          <p>${local.endereco_estabelecimento}</p>
          <p>${local.bairro_estabelecimento} - ${addressData.state}</p>
          <p class='tags'>${icons.clock}${shiftCodes.get(local.codigo_identificador_turno_atendimento)}</p>
        </div>
        <div class='route-info'>
          <p>${local.distancia_do_alvo.toFixed(2)}km<br><span>de distância</span></p>
          <a href="${mapsLink}" target="_blank" rel="noopener noreferrer">${icons.vehicle}Rotas</a>
        </div>
      </article>
      `,
    );
    const lastCardDisplayed = LocationCardsDisplay.lastElementChild;
    lastCardDisplayed.addEventListener("click", () => {
      const coordIndex = parseInt(lastCardDisplayed.id);

      map.flyTo(
        [coords[coordIndex].latitude, coords[coordIndex].longitude],
        15,
        {
          duration: 0.5,
        },
      );
    });
  });
}

function organizeCards(localList = cnesList, coords = coordsList) {
  resultsCT.textContent = localList.length;

  localList.sort((a, b) => a.distancia_do_alvo - b.distancia_do_alvo);

  localList.forEach((local) => {
    coords.push({
      nome: local.nome_fantasia,
      latitude: parseFloat(local.latitude_estabelecimento_decimo_grau),
      longitude: parseFloat(local.longitude_estabelecimento_decimo_grau),
    });
  });
}

function setMinorFilters(filter) {
  const code = cnesCodes.get(filter);

  if (code === "05") {
    typeFilterDisplay.innerHTML = `
      <li><button id='type-filter-active' class="type-filter-btn">Geral</button></li>
      <li><button class="type-filter-btn">Especializado</button></li>
    `;
  }

  const minorFilterBtns = document.querySelectorAll(".type-filter-btn");

  minorFilterBtns.forEach((minorBtn) => {
    minorBtn.addEventListener("click", async () => {
      minorFilterBtns.forEach((btn) => btn.removeAttribute("id"));
      minorBtn.id = "type-filter-active";

      let active = minorBtn.textContent.trim();
      if (active === "Geral") active = "Hospitais";

      // Reseta estado, mapa e turnos
      page = 1;
      LocationCardsDisplay.innerHTML = '<div class="loader"></div>';
      coordsList = [];
      cnesList = [];
      shiftSet.clear();
      document.getElementById("shiftsDrop")?.remove();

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

      document.getElementById("shiftsDrop")?.remove();
      setShiftFilters(); // recria o <select> com os turnos da nova lista
      organizeCards();
      displayCards();
    });
  });
}

function setShiftFilters() {
  const shiftsDropdown = document.createElement("select");
  shiftsDropdown.id = "shiftsDrop";

  shiftsDropdown.insertAdjacentHTML(
    "beforeend",
    `<option value="" disabled selected hidden>Turno de atendimento...</option>`,
  );
  shiftsDropdown.insertAdjacentHTML(
    "beforeend",
    `<option value="todos">Todos</option>`,
  );

  for (const shift of shiftSet) {
    const shiftOption = document.createElement("option");
    shiftOption.value = shift;
    shiftOption.textContent = shiftCodes.get(shift);

    console.log(shiftOption);

    shiftsDropdown.insertAdjacentElement("beforeend", shiftOption);
  }

  shiftFilterDisplay.insertAdjacentElement("beforeend", shiftsDropdown);

  shiftsDropdown.addEventListener("change", (e) => {
    //Se escolher um ele filtra em uma nova lista
    if (e.target.value !== "todos") {
      console.log("filtrou!");

      let filteredCnesList = [];

      console.log(cnesList);
      filteredCnesList = cnesList.filter((local) => {
        return local.codigo_identificador_turno_atendimento === e.target.value;
      });

      console.log(cnesList);
      let filteredCoords = [];

      organizeCards(filteredCnesList, filteredCoords);
      displayCards(filteredCnesList, filteredCoords);

      console.log(filteredCnesList);
    }
    // Se escolher todos, ele mostra a lista original cnesList
    else {
      organizeCards();
      displayCards();
    }
  });
}

function displayMap() {
  const coordsOrigem = [latStart, lngStart];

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

  L.marker([lat, lng]).addTo(map).bindPopup(`<b>${localName}</b>`);
}

addressBar.addEventListener("keyup", async () => {
  //Remove a seleção do botão de localização atual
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

    setShiftFilters();

    organizeCards();

    displayCards();

    console.log(shiftSet);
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

closeContainer.addEventListener("click", () => {
  locationsContainer.classList.remove("open");
  LocationCardsDisplay.innerHTML = '<div class="loader"></div>';
  typeFilterDisplay.innerHTML = "";
  page = 1;
  filter = "";
  cnesList = [];
  coordsList = [];
  shiftSet.clear();
  document.getElementById("shiftsDrop").remove();
  filterBtns.forEach((btn) => {
    btn.classList.remove("primary-filter-active");
  });
  primaryFilter = "";
  currentLocationBtn.classList.remove("current-location-active");
  addressBar.value = "";
  addressSrc = null;
  searchBtn.disabled = true;
});

/*loadMore.addEventListener("click", async () => {
  const primaryFilter = document.querySelector(".primary-filter-active");

  loadMore.textContent = "Carregando...";
  page++;

  await cnesSearch(page);
  loadMore.textContent = "Carregar mais";
});
*/

// !! Código válido somente para mobile !!
const handle = document.querySelector(".locations-handle");
const draggableField = document.querySelector("#locations > article");

const mobile = window.matchMedia(
  "(max-width: 768px), (max-width: 1024px) and (orientation: portrait)",
);

let fieldState = "mid";
let currentFieldY = 0;
let touchY = null;
let startFieldY = 0;
let hasMoved = false;

function calcPosition() {
  const h = draggableField.offsetHeight;

  return {
    open: 0,
    mid: h - window.innerHeight * 0.45,
    closed: h - 48,
  };
}

function snapFieldTo(state) {
  fieldState = state;
  currentFieldY = calcPosition()[state];

  draggableField.style.transform = `translateY(${currentFieldY}px)`;
  LocationCardsDisplay.style.paddingBottom = `${currentFieldY + 16}px`;
}

handle.addEventListener("pointerdown", (e) => {
  // Atribui o valor do eixo Y na qual ocorreu o toque
  touchY = e.clientY;
  // Guarda a posição do painel no momento do toque
  startFieldY = currentFieldY;
  // Sinaliza que o dedo não arrastou na tela
  hasMoved = false;

  handle.setPointerCapture(e.pointerId);
  draggableField.classList.add("drag");
  console.log(touchY, startFieldY);
});

handle.addEventListener("pointermove", (e) => {
  if (touchY === null) return;

  //Onde clicou menos aonde estava. Se for negativo subiu, se for positivo desceu
  const fingerDelta = e.clientY - touchY;

  if (Math.abs(fingerDelta) > 5) hasMoved = true;

  const positions = calcPosition();

  // Quanto mais pra baixo na tela, maior o valor, e por isso
  // math.max calcula o maior valor entre o arrasto e a tela aberta totalmente

  // Nesse caso, o maior valor é a altura mais baixa, impedindo que abra além
  // o máximo definido

  // Da mesma forma, Math.min impede que desça além do limite e esconda o handle
  currentFieldY = Math.min(
    Math.max(fieldY + fingerDelta, positions.open),
    positions.closed,
  );
  draggableField.style.transform = `translateY(${currentFieldY}px)`;
});

function releaseField() {
  if (touchY === null) return;

  touchY = null;
  draggableField.classList.remove("drag");

  // Se o dedo não moveu, ele volta pra onde estava
  if (!hasMoved) return snapFieldTo(fieldState);

  // Se moveu, verificamos qual posição está mais próxima da posição atual
  const positions = calcPosition();
  // Verifica as diferenças entre a posição atual do container
  // e as posições retornadas pela função, e retorna a menor delas
  const closerPosition = Object.keys(positions).reduce((a, b) => {
    return Math.abs(positions[b] - currentFieldY) <
      Math.abs(positions[a] - currentFieldY)
      ? b
      : a;
  });

  snapFieldTo(closerPosition);
}

handle.addEventListener("pointerup", releaseField);
handle.addEventListener("pointercancel", releaseField);

handle.addEventListener("click", () => {
  if (!hasMoved) snapFieldTo(fieldState === "mid" ? "open" : "mid");
  hasMoved = false;
});

function adjustToWindow() {
  if (mobile.matches) {
    snapFieldTo(fieldState);
  } else {
    draggableField.style.transform = "";
    LocationCardsDisplay.style.paddingBottom = "";
  }
}

window.addEventListener("resize", adjustToWindow);
adjustToWindow();
