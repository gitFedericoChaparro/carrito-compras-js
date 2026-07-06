/* =====================================================================
   SIMULADOR DE CARRITO — FÚTBOL STORE
   Proyecto Final JavaScript
   ---------------------------------------------------------------------
   Arquitectura por bloques:
     A) Estado y constantes
     B) Persistencia (localStorage)
     C) Data (fetch asíncrono del catálogo)
     D) Renderizado del DOM
     E) Lógica del carrito (find / map / filter / reduce)
     F) Eventos (delegación + Toastify + SweetAlert2)
     G) Inicialización
   ===================================================================== */


/* =====================================================================
   BLOQUE A — ESTADO Y CONSTANTES
   ===================================================================== */

// Estado en memoria de la aplicación
let productos = [];   // Catálogo cargado desde el JSON
let carrito = [];     // Ítems que el usuario fue agregando

// Clave única para guardar el carrito en localStorage
const CLAVE_STORAGE = "carritoFutbolStore";

// Imagen de respaldo por si la URL del producto no carga
const IMAGEN_FALLBACK = "https://dummyimage.com/300x300/1b7a3d/ffffff&text=Camiseta";

// Referencias fijas al DOM (se cachean una sola vez)
const contenedorProductos = document.getElementById("contenedorProductos");
const contenedorCarrito = document.getElementById("contenedorCarrito");
const totalCarrito = document.getElementById("totalCarrito");
const contadorCarrito = document.getElementById("contadorCarrito");
const btnFinalizar = document.getElementById("btnFinalizar");

// Formateador de moneda argentina (evita concatenar "$" a mano)
const formatoPrecio = (valor) =>
  valor.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });


/* =====================================================================
   BLOQUE B — PERSISTENCIA (localStorage)
   ===================================================================== */

// Guarda el estado actual del carrito como texto JSON
const guardarCarrito = () => {
  localStorage.setItem(CLAVE_STORAGE, JSON.stringify(carrito));
};

// Recupera el carrito guardado; si no hay nada, devuelve un array vacío
const cargarCarrito = () => {
  const guardado = localStorage.getItem(CLAVE_STORAGE);
  carrito = guardado ? JSON.parse(guardado) : [];
};


/* =====================================================================
   BLOQUE C — DATA (FETCH ASÍNCRONO)
   Lee productos.json con async/await y maneja errores con try/catch.
   ===================================================================== */
const cargarProductos = async () => {
  try {
    const respuesta = await fetch("productos.json");

    // Si el servidor responde con error (404, etc.), lo forzamos al catch
    if (!respuesta.ok) {
      throw new Error(`Error al cargar el catálogo (código ${respuesta.status})`);
    }

    productos = await respuesta.json();
    renderizarCatalogo();   // Pintamos el catálogo recién obtenido
  } catch (error) {
    // Notificación de error controlada (sin romper la app)
    notificar(`No se pudo cargar el catálogo. ${error.message}`, "error");
    contenedorProductos.innerHTML = `<p class="carrito__vacio">⚠️ Revisá tu conexión o serví el proyecto con Live Server.</p>`;
  }
};


/* =====================================================================
   BLOQUE D — RENDERIZADO DEL DOM
   Todo el HTML del catálogo y del carrito se genera dinámicamente.
   ===================================================================== */

// Pinta las cards del catálogo usando map para armar el HTML
const renderizarCatalogo = () => {
  contenedorProductos.innerHTML = productos
    .map(
      (producto) => `
      <article class="card">
        <img
          class="card__img"
          src="${producto.imagen}"
          alt="${producto.nombre}"
          onerror="this.src='${IMAGEN_FALLBACK}'"
        />
        <div class="card__body">
          <h3 class="card__nombre">${producto.nombre}</h3>
          <p class="card__precio">${formatoPrecio(producto.precio)}</p>
          <button class="btn btn--agregar" data-accion="agregar" data-id="${producto.id}">
            Agregar al carrito
          </button>
        </div>
      </article>`
    )
    .join("");   // Unimos el array de strings en un solo bloque HTML
};

// Pinta los ítems del carrito, el total y el contador del header
const renderizarCarrito = () => {
  // Estado vacío: mensaje amable y salida temprana
  if (carrito.length === 0) {
    contenedorCarrito.innerHTML = `<p class="carrito__vacio">Tu carrito está vacío 🛒</p>`;
    totalCarrito.textContent = formatoPrecio(0);
    contadorCarrito.textContent = "0";
    return;
  }

  // Generamos una fila por cada producto del carrito con map
  contenedorCarrito.innerHTML = carrito
    .map(
      (item) => `
      <div class="carrito-item">
        <img
          class="carrito-item__img"
          src="${item.imagen}"
          alt="${item.nombre}"
          onerror="this.src='${IMAGEN_FALLBACK}'"
        />
        <div>
          <p class="carrito-item__nombre">${item.nombre}</p>
          <p class="carrito-item__precio">${formatoPrecio(item.precio)} c/u</p>
          <div class="cantidad">
            <button class="cantidad__btn" data-accion="restar" data-id="${item.id}">−</button>
            <span class="cantidad__valor">${item.cantidad}</span>
            <button class="cantidad__btn" data-accion="sumar" data-id="${item.id}">+</button>
          </div>
        </div>
        <button class="carrito-item__eliminar" data-accion="eliminar" data-id="${item.id}" title="Eliminar">
          🗑️
        </button>
      </div>`
    )
    .join("");

  // TOTAL con reduce: acumula precio * cantidad de cada ítem
  const total = carrito.reduce((acum, item) => acum + item.precio * item.cantidad, 0);
  totalCarrito.textContent = formatoPrecio(total);

  // CONTADOR con reduce: suma las cantidades de todos los ítems
  const cantidadTotal = carrito.reduce((acum, item) => acum + item.cantidad, 0);
  contadorCarrito.textContent = cantidadTotal;
};


/* =====================================================================
   BLOQUE E — LÓGICA DEL CARRITO (find / map / filter / reduce)
   Cada operación actualiza el estado, persiste y vuelve a renderizar.
   ===================================================================== */

// Agrega un producto o, si ya existe, incrementa su cantidad (find)
const agregarAlCarrito = (id) => {
  const productoExistente = carrito.find((item) => item.id === id);

  if (productoExistente) {
    // Ya estaba en el carrito: solo aumentamos la cantidad
    productoExistente.cantidad++;
  } else {
    // Buscamos el producto en el catálogo y lo agregamos con cantidad 1
    const producto = productos.find((prod) => prod.id === id);
    carrito.push({ ...producto, cantidad: 1 });
  }

  actualizarCarrito();
  notificar("Producto agregado al carrito ✅", "exito");
};

// Suma una unidad a un producto ya presente (map crea un nuevo array)
const sumarCantidad = (id) => {
  carrito = carrito.map((item) =>
    item.id === id ? { ...item, cantidad: item.cantidad + 1 } : item
  );
  actualizarCarrito();
};

// Resta una unidad; si llega a 0, el producto se elimina del carrito
const restarCantidad = (id) => {
  carrito = carrito
    .map((item) =>
      item.id === id ? { ...item, cantidad: item.cantidad - 1 } : item
    )
    .filter((item) => item.cantidad > 0);   // Descarta los que quedaron en 0

  actualizarCarrito();
};

// Elimina un producto por completo sin importar la cantidad (filter)
const eliminarDelCarrito = (id) => {
  carrito = carrito.filter((item) => item.id !== id);
  actualizarCarrito();
  notificar("Producto eliminado del carrito 🗑️", "error");
};

// Helper: persiste el estado y refresca la vista del carrito de una sola vez
const actualizarCarrito = () => {
  guardarCarrito();
  renderizarCarrito();
};


/* =====================================================================
   BLOQUE F — EVENTOS (delegación + librerías externas)
   ===================================================================== */

// --- Notificaciones con Toastify (colores según el tipo) ---
const notificar = (mensaje, tipo = "exito") => {
  const colores = {
    exito: "#1b7a3d",
    error: "#d33",
  };

  Toastify({
    text: mensaje,
    duration: 2500,
    gravity: "top",
    position: "right",
    style: { background: colores[tipo] || colores.exito, borderRadius: "8px" },
  }).showToast();
};

/* DELEGACIÓN DE EVENTOS
   En lugar de poner un listener por botón, puse UNO en cada contenedor.
   Al hacer clic, leemos data-accion y data-id del botón presionado y
   decidimos qué función ejecutar. Ventaja: funciona también con los
   botones que se crean dinámicamente después. */

// Un único listener para todo el catálogo
contenedorProductos.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-accion]");
  if (!boton) return;   // Se hizo clic fuera de un botón válido

  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === "agregar") {
    agregarAlCarrito(id);
  }
});

// Un único listener para todo el carrito (sumar / restar / eliminar)
contenedorCarrito.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-accion]");
  if (!boton) return;

  const id = Number(boton.dataset.id);
  const acciones = {
    sumar: sumarCantidad,
    restar: restarCantidad,
    eliminar: eliminarDelCarrito,
  };

  // Ejecutamos la función que corresponde a la acción del botón
  acciones[boton.dataset.accion]?.(id);
});

// --- Finalizar compra con SweetAlert2 ---
btnFinalizar.addEventListener("click", () => {
  // No se puede comprar con el carrito vacío
  if (carrito.length === 0) {
    Swal.fire({
      icon: "info",
      title: "Tu carrito está vacío",
      text: "Agregá al menos una camiseta antes de finalizar la compra.",
      confirmButtonColor: "#1b7a3d",
    });
    return;
  }

  // Calculamos el total final con reduce para mostrarlo en el modal
  const total = carrito.reduce((acum, item) => acum + item.precio * item.cantidad, 0);

  Swal.fire({
    icon: "success",
    title: "¡Compra realizada con éxito! 🎉",
    html: `Gracias por tu compra.<br>Total abonado: <strong>${formatoPrecio(total)}</strong>`,
    confirmButtonText: "Seguir comprando",
    confirmButtonColor: "#1b7a3d",
  }).then(() => {
    // Al cerrar el modal: vaciamos el carrito, limpiamos storage y refrescamos
    carrito = [];
    localStorage.removeItem(CLAVE_STORAGE);
    renderizarCarrito();
    notificar("¡Vuelve pronto! 👋", "exito");
  });
});


/* =====================================================================
   BLOQUE G — INICIALIZACIÓN
   Punto de entrada de la aplicación.
   ===================================================================== */
const init = () => {
  cargarCarrito();        // 1) Recuperamos el carrito de localStorage
  renderizarCarrito();    // 2) Lo mostramos (aunque esté vacío)
  cargarProductos();      // 3) Traemos el catálogo del JSON (async)
};

// Arrancamos cuando el DOM está listo
document.addEventListener("DOMContentLoaded", init);
