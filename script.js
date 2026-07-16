(() => {
  'use strict';

  const doc = document;
  const root = doc.documentElement;
  const body = doc.body;
  const header = doc.querySelector('.site-header');
  const navToggle = doc.querySelector('.nav-toggle');
  const navList = doc.querySelector('.nav-list');
  const navLinks = Array.from(doc.querySelectorAll('.nav-link[href^="#"]'));
  const sections = navLinks
    .map((link) => doc.querySelector(link.getAttribute('href')))
    .filter(Boolean);
  const currentSectionLabel = doc.querySelector('[data-current-section]');
  const backToTop = doc.querySelector('#back-to-top');
  const modal = doc.querySelector('#wechat-dialog');
  const modalContext = modal?.querySelector('[data-dialog-context]');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopQuery = window.matchMedia('(min-width: 900px)');

  let prefersReducedMotion = reducedMotionQuery.matches;
  let activeSectionId = 'home';
  let lastModalTrigger = null;
  let scrollFrame = 0;
  let revealObserver = null;
  let sectionObserver = null;

  root.classList.add('js');

  const getHeaderOffset = () => (header ? header.getBoundingClientRect().height : 0);

  const setActiveSection = (id) => {
    if (!id || activeSectionId === id) return;
    activeSectionId = id;

    navLinks.forEach((link) => {
      const isActive = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    const activeSection = doc.getElementById(id);
    if (currentSectionLabel && activeSection) {
      currentSectionLabel.textContent = activeSection.dataset.sectionLabel || '当前章节';
    }
  };

  const setInitialActiveSection = () => {
    const cursor = window.scrollY + window.innerHeight * 0.34;
    let current = sections[0];
    sections.forEach((section) => {
      if (section.offsetTop <= cursor) current = section;
    });
    if (current) {
      activeSectionId = '';
      setActiveSection(current.id);
    }
  };

  const openMenu = () => {
    if (!navToggle || !navList) return;
    navToggle.setAttribute('aria-expanded', 'true');
    navToggle.setAttribute('aria-label', '关闭导航菜单');
    navToggle.classList.add('is-open');
    navList.classList.add('is-open');
    body.classList.add('menu-open');
    window.requestAnimationFrame(() => navLinks[0]?.focus({ preventScroll: true }));
  };

  const closeMenu = (restoreFocus = false) => {
    if (!navToggle || !navList) return;
    const wasOpen = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', '打开导航菜单');
    navToggle.classList.remove('is-open');
    navList.classList.remove('is-open');
    body.classList.remove('menu-open');
    if (restoreFocus && wasOpen) navToggle.focus({ preventScroll: true });
  };

  navToggle?.addEventListener('click', () => {
    const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
    if (isOpen) closeMenu(true);
    else openMenu();
  });

  doc.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) {
      const hash = link.getAttribute('href');
      if (hash && hash.length > 1) {
        const target = doc.querySelector(hash);
        if (target) {
          event.preventDefault();
          const cameFromOpenMenu =
            link.classList.contains('nav-link') &&
            navToggle?.getAttribute('aria-expanded') === 'true';
          closeMenu(false);
          const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - getHeaderOffset());
          if (sections.includes(target)) setActiveSection(target.id);
          window.scrollTo({
            top,
            behavior: prefersReducedMotion ? 'auto' : 'smooth'
          });
          try {
            window.history.pushState(null, '', hash);
          } catch (_error) {}
          if (link.classList.contains('skip-link')) {
            target.focus({ preventScroll: true });
          } else if (cameFromOpenMenu) {
            const targetHeading = target.querySelector('h1, h2');
            if (targetHeading) {
              targetHeading.setAttribute('tabindex', '-1');
              targetHeading.focus({ preventScroll: true });
              targetHeading.addEventListener(
                'blur',
                () => targetHeading.removeAttribute('tabindex'),
                { once: true }
              );
            }
          }
        }
      }
    }

    if (
      navToggle?.getAttribute('aria-expanded') === 'true' &&
      header &&
      !header.contains(event.target)
    ) {
      closeMenu(false);
    }
  });

  const pageRegions = Array.from(doc.querySelectorAll('[data-page-region]'));
  const getModalFocusable = () => {
    if (!modal) return [];
    return Array.from(
      modal.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hidden && element.getClientRects().length > 0);
  };

  const openModal = (trigger) => {
    if (!modal || !modal.hidden) return;
    lastModalTrigger = trigger || doc.activeElement;

    if (modalContext) {
      const inquiry = trigger?.dataset.inquiry;
      modalContext.hidden = !inquiry;
      modalContext.textContent = inquiry ? `您正在咨询：${inquiry}` : '';
    }

    modal.hidden = false;
    body.classList.add('modal-open');
    pageRegions.forEach((region) => region.setAttribute('inert', ''));

    window.requestAnimationFrame(() => {
      modal.classList.add('is-open');
      const focusables = getModalFocusable();
      (focusables[0] || modal.querySelector('.modal__panel'))?.focus({ preventScroll: true });
    });
  };

  const closeModal = () => {
    if (!modal || modal.hidden) return;
    modal.classList.remove('is-open');
    modal.hidden = true;
    body.classList.remove('modal-open');
    pageRegions.forEach((region) => region.removeAttribute('inert'));
    if (lastModalTrigger instanceof HTMLElement) {
      lastModalTrigger.focus({ preventScroll: true });
    }
    lastModalTrigger = null;
  };

  doc.querySelectorAll('[data-open-wechat]').forEach((button) => {
    button.addEventListener('click', () => openModal(button));
  });

  modal?.querySelectorAll('[data-close-dialog]').forEach((control) => {
    control.addEventListener('click', closeModal);
  });

  doc.addEventListener('keydown', (event) => {
    if (modal && !modal.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
        return;
      }

      if (event.key === 'Tab') {
        const focusables = getModalFocusable();
        if (!focusables.length) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && doc.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && doc.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (event.key === 'Escape' && navToggle?.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      closeMenu(true);
    }
  });

  const revealItems = Array.from(doc.querySelectorAll('.reveal'));
  doc.querySelectorAll('.timeline-item').forEach((item, index) => {
    item.style.setProperty('--reveal-delay', `${Math.min(index * 55, 330)}ms`);
  });
  doc.querySelectorAll('.process-step').forEach((item, index) => {
    item.style.setProperty('--reveal-delay', `${Math.min(index * 45, 270)}ms`);
  });

  const setupRevealObserver = () => {
    revealObserver?.disconnect();
    revealObserver = null;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealItems.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.08 }
    );

    revealItems.forEach((item) => revealObserver.observe(item));
  };

  const setupSectionObserver = () => {
    sectionObserver?.disconnect();
    sectionObserver = null;

    if (!('IntersectionObserver' in window)) {
      window.addEventListener('scroll', setInitialActiveSection, { passive: true });
      setInitialActiveSection();
      return;
    }

    sectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      {
        rootMargin: '-22% 0px -62% 0px',
        threshold: [0, 0.01, 0.12]
      }
    );

    sections.forEach((section) => sectionObserver.observe(section));
    setInitialActiveSection();
  };

  const parallaxItems = Array.from(doc.querySelectorAll('[data-parallax]'));
  const updateParallax = () => {
    if (prefersReducedMotion || !desktopQuery.matches) {
      parallaxItems.forEach((item) => item.style.setProperty('--parallax-y', '0px'));
      return;
    }

    const viewportCenter = window.innerHeight / 2;
    parallaxItems.forEach((item) => {
      const rect = item.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const strength = Number(item.dataset.parallax) || 6;
      const itemCenter = rect.top + rect.height / 2;
      const progress = (viewportCenter - itemCenter) / window.innerHeight;
      const offset = Math.max(-strength, Math.min(strength, progress * strength * 2));
      item.style.setProperty('--parallax-y', `${offset.toFixed(2)}px`);
    });
  };

  const updateScrollUi = () => {
    scrollFrame = 0;
    const y = window.scrollY;
    header?.classList.toggle('is-scrolled', y > 24);
    if (backToTop) {
      backToTop.classList.toggle('is-visible', y > 720);
      backToTop.setAttribute('aria-hidden', y > 720 ? 'false' : 'true');
      backToTop.tabIndex = y > 720 ? 0 : -1;
    }
    setInitialActiveSection();
    updateParallax();
  };

  const scheduleScrollUpdate = () => {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollUi);
  };

  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('resize', () => {
    if (desktopQuery.matches) closeMenu(false);
    scheduleScrollUpdate();
  });

  backToTop?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });

  const handleMotionPreference = (event) => {
    prefersReducedMotion = event.matches;
    body.classList.toggle('reduce-motion', prefersReducedMotion);
    setupRevealObserver();
    scheduleScrollUpdate();
  };

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', handleMotionPreference);
    desktopQuery.addEventListener('change', scheduleScrollUpdate);
  } else {
    reducedMotionQuery.addListener(handleMotionPreference);
    desktopQuery.addListener(scheduleScrollUpdate);
  }

  doc.querySelector('#current-year').textContent = String(new Date().getFullYear());
  body.classList.toggle('reduce-motion', prefersReducedMotion);
  setupRevealObserver();
  setupSectionObserver();
  updateScrollUi();
})();
