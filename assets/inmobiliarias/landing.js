'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const settings = window.EBEATS;
  if (!settings) return;

  const trackedUtmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  const campaign = readCampaign();
  const { offer } = settings;

  function write(selector, content) {
    document.querySelectorAll(selector).forEach((element) => {
      element.textContent = content;
    });
  }

  function readCampaign() {
    const params = new URLSearchParams(window.location.search);
    const current = Object.fromEntries(trackedUtmKeys.flatMap((key) => {
      const value = params.get(key)?.trim().replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 180);
      return value ? [[key, value]] : [];
    }));

    try {
      if (Object.keys(current).length) {
        sessionStorage.setItem('ebeats:campaign', JSON.stringify(current));
      } else {
        const stored = JSON.parse(sessionStorage.getItem('ebeats:campaign') || '{}') || {};
        return Object.fromEntries(trackedUtmKeys
          .filter((key) => typeof stored[key] === 'string')
          .map((key) => [key, stored[key]]));
      }
    } catch {
      // La atribución de la visita actual funciona aunque el navegador bloquee el almacenamiento.
    }
    return current;
  }

  function whatsappLink(number, message) {
    const digits = number.replace(/\D/g, '');
    if (!/^[1-9][0-9]{7,14}$/.test(digits)) return '';

    const attribution = Object.entries(campaign).map(([key, value]) => `${key}=${value}`).join(' · ');
    const text = attribution ? `${message}\n\nReferencia: ${attribution}` : message;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  function bindLink(link, url, isWhatsApp = false) {
    if (!url) return;
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (isWhatsApp) link.addEventListener('click', () => track('Contact'));
  }

  function track(event) {
    window.fbq?.('track', event);
  }

  function loadPixel(id) {
    if (!/^\d{5,25}$/.test(id)) return;

    if (!window.fbq) {
      const pixel = (...args) => {
        if (pixel.callMethod) pixel.callMethod(...args);
        else pixel.queue.push(args);
      };
      pixel.push = pixel;
      pixel.loaded = true;
      pixel.version = '2.0';
      pixel.queue = [];
      window.fbq = window._fbq = pixel;

      const script = document.createElement('script');
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      script.async = true;
      document.head.append(script);
    }
    window.fbq('init', id);
    track('ViewContent');
  }

  function initializeDemo() {
    const button = document.querySelector('[data-demo-play]');
    if (!button) return;

    const chat = document.querySelector('#demo-chat');
    const thread = chat.querySelector('.demo-thread');
    const lines = Array.from(thread.children);
    const label = button.querySelector('span');
    const icon = button.querySelector('use');
    const status = chat.querySelector('[data-demo-status]');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;

    function finish() {
      window.clearTimeout(timer);
      chat.classList.remove('is-playing');
      label.textContent = 'Reproducir de nuevo';
      icon.setAttribute('href', '/assets/inmobiliarias/icons.svg#replay');
      status.textContent = 'La conversación completa está disponible.';
    }

    function showLine(index) {
      const line = lines[index];
      line.classList.add('is-visible');
      thread.scrollTo({ top: Math.max(0, line.offsetTop + line.offsetHeight - thread.clientHeight + 12), behavior: 'smooth' });
      if (index + 1 < lines.length) timer = window.setTimeout(() => showLine(index + 1), 1100);
      else finish();
    }

    button.hidden = false;
    button.addEventListener('click', () => {
      if (chat.classList.contains('is-playing') || reduceMotion.matches) {
        thread.scrollTo({ top: 0, behavior: 'instant' });
        finish();
        return;
      }
      lines.forEach((line) => line.classList.remove('is-visible'));
      chat.classList.add('is-playing');
      thread.scrollTo({ top: 0, behavior: 'instant' });
      label.textContent = 'Mostrar chat completo';
      status.textContent = 'Reproduciendo la conversación.';
      showLine(0);
    });
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches && chat.classList.contains('is-playing')) finish();
    });
  }

  function initializeVideo(details) {
    const videoUrl = settings.supportVideoUrl;
    if (!details || !videoUrl) return;

    const video = details.querySelector('video');
    const error = details.querySelector('[data-video-error]');
    details.addEventListener('toggle', () => {
      if (details.open && !video.hasAttribute('src')) {
        video.src = videoUrl;
        if (settings.supportVideoCaptions) {
          const captions = document.createElement('track');
          captions.kind = 'captions';
          captions.srclang = 'es';
          captions.label = 'Español';
          captions.src = settings.supportVideoCaptions;
          captions.default = true;
          video.append(captions);
        }
      }
      if (!details.open) video.pause();
    });
    video.addEventListener('error', () => {
      video.hidden = true;
      error.hidden = false;
    });

    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        const response = await fetch(videoUrl, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
        details.hidden = !response.ok || !response.headers.get('Content-Type')?.startsWith('video/');
      } catch {
        // El archivo de apoyo es opcional.
      }
    }, { rootMargin: '400px' });
    observer.observe(details.parentElement);
  }

  function initializeQuiz() {
    const quiz = document.querySelector('[data-quiz]');
    if (!quiz) return;

    const questions = [
      {
        label: 'Rol',
        title: '¿Qué rol tienes en el negocio?',
        choices: [
          ['owner', 'Soy dueño o dirijo el negocio'],
          ['team', 'Formo parte del equipo'],
          ['independent', 'Trabajo por mi cuenta'],
          ['advisor', 'Acompaño a otra empresa o proyecto']
        ]
      },
      {
        label: 'Tipo de negocio',
        title: '¿A qué se dedica tu negocio?',
        choices: [
          ['services', 'Servicios profesionales o técnicos'],
          ['commerce', 'Comercio físico o en línea'],
          ['appointments', 'Servicios con citas o reservas'],
          ['other', 'Otro rubro']
        ]
      },
      {
        label: 'Problema principal',
        title: '¿Dónde se pierde más tiempo?',
        choices: [
          ['reply', 'Atender consultas y solicitudes'],
          ['followup', 'Dar seguimiento a ventas, citas o pedidos'],
          ['operations', 'Coordinar tareas o actualizar información'],
          ['overall', 'Todavía quiero identificarlo']
        ]
      },
      {
        label: 'Proceso actual',
        title: '¿Cómo manejan ese trabajo hoy?',
        choices: [
          ['manual', 'Principalmente a mano'],
          ['fragmented', 'Con varias herramientas y pasos manuales'],
          ['automated', 'Hay una automatización que queremos mejorar'],
          ['starting', 'El proceso todavía se está definiendo']
        ]
      },
      {
        label: 'Plazo',
        title: '¿Cuándo quisieras empezar?',
        choices: [
          ['now', 'Este mes'],
          ['soon', 'En uno a tres meses'],
          ['explore', 'Por ahora estoy evaluando opciones']
        ]
      }
    ];
    const priorities = {
      reply: 'cómo entran las solicitudes y quién las responde',
      followup: 'cómo se asignan, se actualizan y se cierran los pendientes',
      operations: 'qué tareas se repiten y dónde se vuelve a ingresar información',
      overall: 'en qué parte de la operación se acumula el trabajo'
    };
    const questionPanel = quiz.querySelector('[data-quiz-question]');
    const resultPanel = quiz.querySelector('[data-quiz-result]');
    const stepLabel = quiz.querySelector('[data-quiz-step]');
    const progress = quiz.querySelector('[data-quiz-progress]');
    const questionTitle = quiz.querySelector('[data-quiz-title]');
    const options = quiz.querySelector('[data-quiz-options]');
    const back = quiz.querySelector('[data-quiz-back]');
    const next = quiz.querySelector('[data-quiz-next]');
    const resultTitle = quiz.querySelector('[data-quiz-result-title]');
    const resultDescription = quiz.querySelector('[data-quiz-result-description]');
    const whatsapp = quiz.querySelector('[data-quiz-whatsapp]');
    const booking = quiz.querySelector('[data-quiz-booking]');
    const answers = Array(questions.length).fill(null);
    let step = 0;
    let leadTracked = false;

    function focusPanel(element) {
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }

    function showQuestion(moveFocus = false) {
      const question = questions[step];
      questionPanel.hidden = false;
      resultPanel.hidden = true;
      stepLabel.textContent = `Pregunta ${step + 1} de ${questions.length}`;
      progress.max = questions.length;
      progress.value = step + 1;
      questionTitle.textContent = question.title;
      const choices = question.choices.map((choice) => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        label.className = 'quiz-option';
        input.type = 'radio';
        input.name = 'respuesta-quiz';
        input.value = choice[0];
        input.checked = answers[step] === choice;
        input.addEventListener('change', () => {
          answers[step] = choice;
          next.disabled = false;
        });
        label.append(input, choice[1]);
        return label;
      });
      options.replaceChildren(...choices);
      back.hidden = step === 0;
      next.disabled = !answers[step];
      next.querySelector('span').textContent = step === questions.length - 1 ? 'Ver mi resultado' : 'Siguiente';
      if (moveFocus) focusPanel(questionTitle);
    }

    function showResult() {
      const [, , priority, process, timeline] = answers.map(([key]) => key);
      let consultationTopic = 'Revisión de un proceso';
      let heading = 'Revisemos el proceso que elegiste';
      let description = `En la llamada podemos revisar ${priorities[priority]} y decidir qué evidencia necesitamos para entender el problema.`;

      if (priority === 'overall' || process === 'starting') {
        consultationTopic = 'Identificación del problema';
        heading = 'Encontremos dónde se acumula el trabajo';
        description = 'Podemos reconstruir un caso reciente, ubicar dónde se demora y elegir el primer proceso que vale la pena revisar.';
      } else if (timeline === 'now') {
        consultationTopic = 'Proceso prioritario este mes';
        heading = 'Empecemos por el problema más urgente';
        description = `Podemos revisar ${priorities[priority]} y acordar qué cambio tiene sentido evaluar este mes.`;
      }

      const summary = questions.map((question, index) => `${question.label}: ${answers[index][1]}`);
      const message = [settings.whatsapp.bookingMessage, '', `Tema de la consultoría: ${consultationTopic}`, ...summary].join('\n');
      const url = whatsappLink(settings.whatsapp.number, message);
      whatsapp.hidden = !url;
      if (url) bindLink(whatsapp, url);
      resultTitle.textContent = heading;
      resultDescription.textContent = description;
      questionPanel.hidden = true;
      resultPanel.hidden = false;
      leadTracked = false;
      focusPanel(resultTitle);
    }

    function trackLead() {
      if (leadTracked) return;
      leadTracked = true;
      track('Lead');
    }

    back.addEventListener('click', () => {
      step -= 1;
      showQuestion(true);
    });
    next.addEventListener('click', () => {
      if (!answers[step]) return;
      if (step === questions.length - 1) {
        showResult();
        return;
      }
      step += 1;
      showQuestion(true);
    });
    quiz.querySelector('[data-quiz-edit]').addEventListener('click', () => {
      step = 0;
      showQuestion(true);
    });
    whatsapp.addEventListener('click', () => {
      track('Contact');
      trackLead();
    });
    if (settings.bookingUrl) {
      bindLink(booking, settings.bookingUrl);
      booking.hidden = false;
      booking.addEventListener('click', trackLead);
    }

    quiz.hidden = false;
    showQuestion();
    const floatingWhatsapp = document.querySelector('.whatsapp-float');
    if (floatingWhatsapp && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        floatingWhatsapp.toggleAttribute('hidden', entry.isIntersecting);
      });
      observer.observe(quiz);
    }
  }

  write('[data-brand]', settings.brand);
  document.querySelectorAll('a.wordmark').forEach((link) => {
    link.setAttribute('aria-label', `${settings.brand}, inicio`);
  });
  write('[data-headline]', offer.headline);
  write('[data-description]', offer.description);
  write('[data-hero-note]', `Primera llamada de ${offer.bookingMinutes} minutos sin costo.`);
  write('[data-contact-description]', `Responde cinco preguntas y solicita una primera llamada de ${offer.bookingMinutes} minutos sin costo.`);
  write('[data-privacy-email]', settings.privacyEmail);
  document.querySelectorAll('a[data-privacy-email]').forEach((link) => { link.href = `mailto:${settings.privacyEmail}`; });

  document.querySelectorAll('[data-wa]').forEach((link) => {
    bindLink(link, whatsappLink(settings.whatsapp.number, settings.whatsapp.message), true);
  });

  if (settings.proposalUrl) {
    const proposal = document.querySelector('[data-proposal-section]');
    if (proposal) {
      proposal.querySelector('[data-proposal]').href = settings.proposalUrl;
      proposal.hidden = false;
    }
  }

  if (document.querySelector('.hero')) loadPixel(settings.metaPixelId);
  initializeDemo();
  initializeVideo(document.querySelector('[data-support-video]'));
  initializeQuiz();
});
