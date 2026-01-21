// ==UserScript==
// @name         Flashcore Overlay
// @namespace    http://tampermonkey.net/
// @version      7.0
// @description  Añade un botón circular para mostrar overlays de partidos en Flashcore con agrupación por liga
// @author       TuNombre
// @match        https://www.flashscore.es/*
// @grant        GM_addStyle
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    // --- ESTILOS CSS PARA EL BOTÓN Y OVERLAY ---
    GM_addStyle(`
        /* Estilo del botón circular */
        .fc-overlay-btn {
            position: absolute;
            right: 10px;
            bottom: 10px;
            width: 30px;
            height: 30px;
            border-radius: 50%;
            background-color: #007bff;
            color: white;
            border: none;
            cursor: pointer;
            font-size: 16px;
            font-weight: bold;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            box-shadow: 0 2px 5px rgba(0,0,0,0.3);
        }
        .fc-overlay-btn:hover {
            background-color: #0056b3;
        }

        /* Contenedor del overlay */
        .fc-overlay {
            position: fixed;
            top: 50px;
            left: 50px;
            z-index: 2147483647;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 4px 20px rgba(0,0,0,0.8);
            background-color: #000000 !important;
            min-width: 400px;
            border: 1px solid #333;
            cursor: default !important;
        }

        .fc-overlay .fc-overlay-btn {
            display: none !important;
        }

        /* Para asegurarse de que el overlay esté siempre visible */
        .fc-overlay.always-on-top {
            z-index: 2147483647 !important;
        }

        /* Estilo para el contenedor interno del overlay */
        .fc-overlay-inner {
            width: 100%;
            height: 100%;
            overflow: auto;
            background-color: #000000;
            cursor: default !important;
        }

        /* Estilo para el encabezado de la liga */
        .fc-overlay-header {
            padding: 8px 12px;
            background: #1a1a1a;
            border-bottom: 1px solid #333;
            color: white;
            font-weight: bold;
            font-size: 12px;
            cursor: default !important;
        }

        /* Contenedor de partidos */
        .fc-matches-container {
            padding: 10px;
            background-color: #000000;
            cursor: default !important;
        }

        /* Ocultar elementos no deseados en el overlay */
        .fc-overlay .headerLeague__star,
        .fc-overlay .wizard__relativeWrapper,
        .fc-overlay .headerLeague__actions,
        .fc-overlay .anclar-partido-btn,
        .fc-overlay .wcl-favorite_ggUc2,
        .fc-overlay .wcl-pin_J5btx,
        .fc-overlay .wcl-accordion_7Fi80 {
            display: none !important;
        }

        /* Prevenir cualquier interacción con clics simples */
        .fc-overlay a {
            pointer-events: none !important;
        }

        .fc-overlay .eventRowLink {
            display: none !important;
        }

        /* Asegurar que los partidos se muestren correctamente */
        .fc-overlay .event__match {
            display: grid !important;
            grid-template-columns: 30px auto 1fr auto 30px 40px;
            grid-template-rows: auto auto;
            align-items: center;
            padding: 8px 10px;
            background-color: #000000;
            min-height: 60px;
            gap: 4px;
            width: 100%;
            box-sizing: border-box;
            margin-bottom: 5px;
            border-bottom: 1px solid #333;
            cursor: default !important;
        }

        .fc-overlay .event__match:last-child {
            border-bottom: none;
        }

        /* Estilos específicos para elementos del partido */
        .fc-overlay .event__stage {
            grid-column: 1;
            grid-row: 1 / span 2;
            color: #ff4444 !important;
            font-size: 11px;
            text-align: center;
            white-space: nowrap;
        }

        .fc-overlay .event__logo--home {
            grid-column: 2;
            grid-row: 1;
            width: 20px;
            height: 20px;
        }

        .fc-overlay .event__participant--home {
            grid-column: 3;
            grid-row: 1;
            color: #ffffff !important;
            font-size: 12px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .fc-overlay .event__score--home {
            grid-column: 4;
            grid-row: 1;
            color: #ffffff !important;
            font-size: 14px;
            font-weight: bold;
            text-align: center;
        }

        .fc-overlay .event__part--home {
            grid-column: 5;
            grid-row: 1;
            color: #cccccc !important;
            font-size: 11px;
            text-align: center;
        }

        .fc-overlay .event__logo--away {
            grid-column: 2;
            grid-row: 2;
            width: 20px;
            height: 20px;
        }

        .fc-overlay .event__participant--away {
            grid-column: 3;
            grid-row: 2;
            color: #ffffff !important;
            font-size: 12px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .fc-overlay .event__score--away {
            grid-column: 4;
            grid-row: 2;
            color: #ffffff !important;
            font-size: 14px;
            font-weight: bold;
            text-align: center;
        }

        .fc-overlay .event__part--away {
            grid-column: 5;
            grid-row: 2;
            color: #cccccc !important;
            font-size: 11px;
            text-align: center;
        }

        .fc-overlay .event__icon--tv {
            grid-column: 6;
            grid-row: 1 / span 2;
            align-self: center;
            justify-self: center;
        }

        /* Estilo para el botón de cerrar con cursor normal */
        .fc-close-btn {
            cursor: default !important;
        }
    `);

    // --- VARIABLES GLOBALES ---
    let isDragging = false;
    let dragOffset = { x: 0, y: 0 };
    let dragTarget = null;
    let clickStartTime = 0;
    let clickStartX = 0;
    let clickStartY = 0;
    let sharedOverlay = null; // Overlay compartido para todos los partidos

    // --- FUNCIONES DE CLONADO CON ESTILOS ---

    // Función para obtener los estilos computados de un elemento y convertirlos a texto CSS
    function getComputedStyleText(element) {
        const computed = getComputedStyle(element);
        let styleText = '';

        // Copiar todas las propiedades CSS
        for (let i = 0; i < computed.length; i++) {
            const prop = computed[i];
            // Excluir algunas propiedades que pueden causar problemas
            if (!['width', 'height', 'position', 'top', 'left', 'right', 'bottom', 'z-index'].includes(prop)) {
                const value = computed.getPropertyValue(prop);
                if (value) {
                    styleText += `${prop}:${value};`;
                }
            }
        }

        return styleText;
    }

    // Función para clonar un elemento y todos sus hijos con estilos computados
    function cloneWithStyles(element) {
        const clone = element.cloneNode(false);

        // Aplicar estilos computados al clon
        clone.setAttribute('style', getComputedStyleText(element));

        // Clonar todos los hijos recursivamente
        for (let i = 0; i < element.childNodes.length; i++) {
            const child = element.childNodes[i];

            if (child.nodeType === Node.ELEMENT_NODE) {
                clone.appendChild(cloneWithStyles(child));
            } else if (child.nodeType === Node.TEXT_NODE) {
                clone.appendChild(document.createTextNode(child.textContent));
            }
        }

        return clone;
    }

    // Función para obtener el identificador único de una liga
    function getLeagueIdentifier(leagueHeader) {
        if (!leagueHeader) return null;

        const titleElement = leagueHeader.querySelector('.headerLeague__title-text');
        const categoryElement = leagueHeader.querySelector('.headerLeague__category-text');

        if (titleElement && categoryElement) {
            return `${categoryElement.textContent}:${titleElement.textContent}`;
        }

        return leagueHeader.textContent;
    }

    // --- FUNCIONES PRINCIPALES ---

    // Función para crear el botón circular en cada partido
    function createOverlayButton(matchElement) {
        if (matchElement.querySelector('.fc-overlay-btn')) {
            return;
        }

        const btn = document.createElement('button');
        btn.className = 'fc-overlay-btn';
        btn.textContent = '⬚';
        btn.title = 'Abrir overlay del partido';

        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            e.preventDefault();
            createOverlay(matchElement);
        });

        matchElement.style.position = 'relative';
        matchElement.appendChild(btn);
    }

    // Función para obtener el encabezado de liga de un partido
    function getLeagueHeaderForMatch(matchElement) {
        let leagueHeader = null;

        // Buscar el encabezado de liga correcto recorriendo hacia atrás desde el partido
        let currentElement = matchElement.previousElementSibling;
        let parent = matchElement.parentElement;

        // Primero buscar entre los hermanos anteriores
        while (currentElement) {
            if (currentElement.querySelector && currentElement.querySelector('.headerLeague__body')) {
                leagueHeader = currentElement.querySelector('.headerLeague__body');
                break;
            }
            if (currentElement.classList && currentElement.classList.contains('headerLeague__body')) {
                leagueHeader = currentElement;
                break;
            }
            currentElement = currentElement.previousElementSibling;
        }

        // Si no se encontró entre hermanos, buscar en el padre inmediato
        if (!leagueHeader && parent) {
            // Buscar el header más cercano dentro del mismo contenedor de evento
            const eventContainer = matchElement.closest('.event') || matchElement.closest('.leagues--live');
            if (eventContainer) {
                // Obtener todos los elementos previos al partido dentro del contenedor
                const allElements = Array.from(eventContainer.children);
                const matchIndex = allElements.indexOf(matchElement) !== -1
                    ? allElements.indexOf(matchElement)
                    : allElements.findIndex(el => el.contains(matchElement));

                // Buscar el header más cercano antes del partido
                for (let i = matchIndex - 1; i >= 0; i--) {
                    const el = allElements[i];
                    if (el.querySelector && el.querySelector('.headerLeague__body')) {
                        leagueHeader = el.querySelector('.headerLeague__body');
                        break;
                    }
                    if (el.classList && el.classList.contains('headerLeague__body')) {
                        leagueHeader = el;
                        break;
                    }
                }

                // Si aún no se encuentra, buscar el primer header del contenedor (fallback)
                if (!leagueHeader) {
                    leagueHeader = eventContainer.querySelector('.headerLeague__body');
                }
            }
        }

        return leagueHeader;
    }

    // Función para crear o reutilizar el overlay compartido
    function createOverlay(matchElement) {
        // Si ya existe el overlay compartido, solo agregar el partido
        if (sharedOverlay && document.body.contains(sharedOverlay)) {
            addMatchToOverlay(sharedOverlay, matchElement);
            bringToFront(sharedOverlay);
            return;
        }

        // Crear un nuevo overlay compartido
        const overlay = document.createElement('div');
        overlay.className = 'fc-overlay always-on-top';

        const overlayInner = document.createElement('div');
        overlayInner.className = 'fc-overlay-inner';

        // Contenedor para los partidos (sin encabezado global, cada partido tendrá el suyo)
        const matchesContainer = document.createElement('div');
        matchesContainer.className = 'fc-matches-container';
        overlayInner.appendChild(matchesContainer);

        overlay.appendChild(overlayInner);
        document.body.appendChild(overlay);

        // Guardar referencia al overlay compartido
        sharedOverlay = overlay;

        // Agregar el primer partido al overlay
        addMatchToOverlay(overlay, matchElement);

        // --- CONFIGURAR DRAG AND DROP MEJORADO ---
        overlay.addEventListener('mousedown', function (e) {
            if (e.button === 0) {
                clickStartTime = Date.now();
                clickStartX = e.clientX;
                clickStartY = e.clientY;
                isDragging = false;

                // Solo iniciar drag después de un pequeño delay y movimiento
                setTimeout(() => {
                    if (isDragging) {
                        dragTarget = overlay;
                        dragOffset.x = e.clientX - overlay.getBoundingClientRect().left;
                        dragOffset.y = e.clientY - overlay.getBoundingClientRect().top;
                        bringToFront(overlay);
                    }
                }, 100);

                e.preventDefault();
            }
        });

        overlay.addEventListener('mousemove', function (e) {
            if (clickStartTime > 0) {
                const moveX = Math.abs(e.clientX - clickStartX);
                const moveY = Math.abs(e.clientY - clickStartY);

                if (moveX > 5 || moveY > 5) {
                    isDragging = true;
                }
            }
        });

        // --- DOBLE CLIC PARA ABRIR ENLACE ---
        overlay.addEventListener('dblclick', function (e) {
            // Buscar el partido clicado
            const matchItem = e.target.closest('.fc-match-item');
            if (matchItem && matchItem.dataset.matchLink) {
                window.open(matchItem.dataset.matchLink, '_blank');
            }
            bringToFront(overlay);
            e.preventDefault();
        });

        // --- PREVENIR MENÚ CONTEXTUAL POR DEFECTO ---
        overlay.addEventListener('contextmenu', function (e) {
            e.preventDefault();
        });

        // --- PREVENIR CLIC SIMPLE ---
        overlay.addEventListener('click', function (e) {
            const currentTime = Date.now();
            const moveX = Math.abs(e.clientX - clickStartX);
            const moveY = Math.abs(e.clientY - clickStartY);

            // Solo es un clic simple si no hubo movimiento significativo
            if (currentTime - clickStartTime < 300 && moveX < 5 && moveY < 5) {
                bringToFront(overlay);
                e.preventDefault();
                e.stopPropagation();
            }
        });

        overlay.addEventListener('mouseup', function () {
            clickStartTime = 0;
            isDragging = false;
        });
    }

    // Función para agregar un partido a un overlay existente
    function addMatchToOverlay(overlay, matchElement) {
        const matchesContainer = overlay.querySelector('.fc-matches-container');
        if (!matchesContainer) return;

        // Obtener el enlace del partido original para el doble clic
        const originalLink = matchElement.querySelector('a.eventRowLink');
        const matchLink = originalLink ? originalLink.href : null;

        // Crear un contenedor para el partido con su encabezado
        const matchItem = document.createElement('div');
        matchItem.className = 'fc-match-item';
        matchItem.style.borderBottom = '2px solid #444';
        matchItem.style.marginBottom = '5px';
        if (matchLink) {
            matchItem.dataset.matchLink = matchLink;
        }

        // Obtener y agregar el encabezado de liga específico para este partido
        const leagueHeader = getLeagueHeaderForMatch(matchElement);
        const leagueId = leagueHeader ? getLeagueIdentifier(leagueHeader) : null;

        // Guardar el identificador del torneo en el contenedor
        if (leagueId) {
            matchItem.dataset.leagueId = leagueId;
        }

        // Buscar si ya existe un partido del mismo torneo
        const existingMatches = matchesContainer.querySelectorAll('.fc-match-item');
        let lastMatchOfSameLeague = null;
        let leagueAlreadyExists = false;

        // Recorrer todos los partidos para encontrar el último del mismo torneo
        existingMatches.forEach(match => {
            if (match.dataset.leagueId === leagueId) {
                lastMatchOfSameLeague = match;
                leagueAlreadyExists = true;
            }
        });

        // Solo agregar el encabezado si este torneo NO existe ya en la lista
        if (leagueHeader && !leagueAlreadyExists) {
            const headerClone = cloneWithStyles(leagueHeader);

            // Eliminar elementos no deseados del encabezado
            const unwantedElements = headerClone.querySelectorAll('.headerLeague__star, .wizard__relativeWrapper, .headerLeague__actions');
            unwantedElements.forEach(el => el.remove());

            const headerContainer = document.createElement('div');
            headerContainer.className = 'fc-overlay-header';
            headerContainer.appendChild(headerClone);
            matchItem.appendChild(headerContainer);
        }

        // Clonar el partido completo con todos sus estilos
        const matchClone = cloneWithStyles(matchElement);

        // Remover el botón de overlay del clon para evitar duplicados
        const btnClone = matchClone.querySelector('.fc-overlay-btn');
        if (btnClone) {
            btnClone.remove();
        }

        // Remover el enlace principal para prevenir navegación accidental
        const rowLink = matchClone.querySelector('.eventRowLink');
        if (rowLink) {
            rowLink.remove();
        }

        // Remover botones de favoritos y otros elementos no deseados
        const unwantedElements = matchClone.querySelectorAll('.wcl-favorite_ggUc2, .anclar-partido-btn');
        unwantedElements.forEach(el => el.remove());

        // Asegurar que el overlay tenga el ancho adecuado
        matchClone.style.width = '100%';
        matchClone.style.boxSizing = 'border-box';

        matchItem.appendChild(matchClone);

        // --- CLIC DERECHO PARA ELIMINAR SOLO ESTE PARTIDO DE LA LISTA ---
        matchItem.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            e.stopPropagation();
            // Eliminar solo este partido de la lista
            matchItem.remove();

            // Si no quedan más partidos, eliminar el overlay completo
            if (matchesContainer.children.length === 0) {
                overlay.remove();
                sharedOverlay = null;
            }
        });

        // Si existe un partido del mismo torneo, insertar después de él
        // Si no, añadir al final
        if (lastMatchOfSameLeague) {
            lastMatchOfSameLeague.insertAdjacentElement('afterend', matchItem);
        } else {
            matchesContainer.appendChild(matchItem);
        }
    }

    // Función para traer un overlay al frente
    function bringToFront(overlay) {
        let maxZIndex = 2147483640;
        document.querySelectorAll('.fc-overlay').forEach(ov => {
            const zIndex = parseInt(window.getComputedStyle(ov).zIndex);
            if (zIndex > maxZIndex) maxZIndex = zIndex;
        });
        overlay.style.zIndex = (maxZIndex + 1).toString();
    }

    // Manejadores globales para el drag and drop
    document.addEventListener('mousemove', function (e) {
        if (isDragging && dragTarget) {
            dragTarget.style.left = (e.clientX - dragOffset.x) + 'px';
            dragTarget.style.top = (e.clientY - dragOffset.y) + 'px';
        }
    });

    document.addEventListener('mouseup', function () {
        isDragging = false;
        dragTarget = null;
    });

    // Función para agregar botones a todos los partidos visibles
    function addButtonsToAllMatches() {
        const matches = document.querySelectorAll('.event__match:not(.fc-processed)');
        matches.forEach(function (match) {
            match.classList.add('fc-processed');
            createOverlayButton(match);
        });
    }

    function handleExpandableSections() {
        const expandButtons = document.querySelectorAll('[data-testid="wcl-accordionButton"]');
        expandButtons.forEach(button => {
            if (!button.hasAttribute('data-fc-listener')) {
                button.setAttribute('data-fc-listener', 'true');
                button.addEventListener('click', function () {
                    setTimeout(addButtonsToAllMatches, 500);
                });
            }
        });
    }

    // --- OBSERVAR CAMBIOS EN EL DOM ---
    const observer = new MutationObserver(function (mutations) {
        let shouldCheckMatches = false;

        mutations.forEach(function (mutation) {
            if (mutation.addedNodes.length) {
                shouldCheckMatches = true;
                mutation.addedNodes.forEach(function (node) {
                    if (node.nodeType === 1 && node.classList && node.classList.contains('event__match')) {
                        node.classList.add('fc-processed');
                        createOverlayButton(node);
                    }
                });
            }
        });

        if (shouldCheckMatches) {
            setTimeout(addButtonsToAllMatches, 100);
        }

        handleExpandableSections();
    });

    // --- INICIALIZACIÓN ---
    function init() {
        addButtonsToAllMatches();
        handleExpandableSections();

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Mantener overlays en primer plano
    setInterval(() => {
        document.querySelectorAll('.fc-overlay').forEach(overlay => {
            const currentZIndex = parseInt(window.getComputedStyle(overlay).zIndex);
            if (currentZIndex < 2147483640) {
                overlay.style.zIndex = '2147483640';
            }
        });
    }, 1000);

    setInterval(addButtonsToAllMatches, 2000);
})();