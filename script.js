"use strict";

const addressBar = document.querySelector("#address-search-bar");
const filterBtns = document.querySelectorAll(".primary-filter-btn");
const searchBtn = document.querySelector("#search-btn");

const locationsContainer = document.querySelector("#locations");

let addressType;
let locationAddress;

async function cepSearch() {
    const data = await fetch(`https://brasilapi.com.br/api/cep/v1/${locationAddress}`, {mode: 'cors'});

    if (!data.ok) {
        throw new Error("CEP não encontrado.");
    }

    return await data.json();
};

/* CORS Bloqueado! Arrumei com uma extensão,
mas tem que criar um servidor local pra fazer a requisição
antes de publicar. A API bloqueia requisições feitas diretamente pelo frontend*/
async function hospitalSearch(uf) {
    console.log(uf);
    const returnDataH = await fetch(`https://apidadosabertos.saude.gov.br/assistencia-a-saude/hospitais-e-leitos?uf=${uf}&limit=10&offset=0`, {mode: 'cors'});

    const hData = await returnDataH.json();
    console.log(hData.hospitais_leitos);

    hData.hospitais_leitos.forEach(hospital => {
        console.log('ok');
        locationsContainer.innerHTML += `<div class="card"><h3>${hospital.nome_do_hospital}</h3>
                                        <p>${hospital.nome_do_municipio_onde_fica_o_hospital} - ${uf}</p>
                                        <p>${hospital.descricao_do_tipo_da_unidade}<p></div>`;
    })
    console.log('saiu');

    
};

async function ubsSearch() {
    
}

addressBar.addEventListener("change", () => {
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

      addressType = 'CEP'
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

searchBtn.addEventListener("click", async () => {
    const primaryFilter = document.querySelector('.primary-filter-active');

    if (primaryFilter && addressType) {

        const addressData = await cepSearch();

        if (primaryFilter.textContent === 'Hospitais') {
            hospitalSearch(addressData.state)
        } else if (primaryFilter.textContent === 'UBS') {

        }
    
    } else {

    }

});

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    console.log('click');

    filterBtns.forEach((btn) => {
      btn.classList.remove("primary-filter-active");
    });

    btn.classList.add("primary-filter-active");
  });
});
