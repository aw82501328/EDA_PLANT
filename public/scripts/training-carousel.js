import { escapeHtml as html } from './ui.js';

const wrap = (index, length) => ((index % length) + length) % length;

export function trainingCarousel(photos) {
  if (!photos.length) return '';
  const multiple = photos.length > 1;
  const positions = multiple ? [-1, 0, 1] : [0];
  return `<section class="training-carousel" aria-label="培训照片" aria-roledescription="轮播图">
    <figure>
      <div class="training-carousel-stage${multiple ? '' : ' is-single'}">
        ${positions.map((position) => {
          const photo = photos[wrap(position, photos.length)];
          return `<img data-position="${position}" src="${html(photo.src)}" width="${photo.width}" height="${photo.height}"
            alt="${position === 0 ? html(photo.alt) : ''}" loading="lazy" draggable="false">`;
        }).join('')}
        ${multiple ? `<button type="button" data-step="-1" aria-label="上一张：${html(photos.at(-1).caption)}"></button>
          <button type="button" data-step="1" aria-label="下一张：${html(photos[1].caption)}"></button>` : ''}
      </div>
      <figcaption>
        <span data-caption>${html(photos[0].caption)}</span>
        ${multiple ? `<span class="training-carousel-count">1 / ${photos.length}</span>` : ''}
      </figcaption>
    </figure>
    <span class="training-carousel-announcement" role="status" data-carousel-status></span>
  </section>`;
}

export function bindTrainingCarousel(container, photos) {
  const carousel = container.querySelector('.training-carousel');
  if (!carousel || photos.length < 2) return;
  const stage = carousel.querySelector('.training-carousel-stage');
  const frames = [...stage.querySelectorAll('img')];
  const previews = stage.querySelectorAll('button[data-step]');
  const caption = carousel.querySelector('[data-caption]');
  const count = carousel.querySelector('.training-carousel-count');
  const status = carousel.querySelector('[data-carousel-status]');
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let browsingManually = false;
  let inView = false;
  let timer;
  let touchStart;
  let handledTouch = false;

  function show(index) {
    const next = wrap(index, photos.length);
    if (next === active) return;
    const animateStep = Math.abs(index - active) === 1 && !motionPreference.matches;
    const direction = Math.sign(index - active);
    // Reuse the selected preview as the main image. Recycle the far image on the other side.
    if (direction > 0) frames.push(frames.shift());
    else frames.unshift(frames.pop());
    active = next;
    frames.forEach((frame, slot) => {
      const position = slot - 1;
      const photo = photos[wrap(active + position, photos.length)];
      for (const animation of frame.getAnimations()) animation.cancel();
      frame.dataset.position = position;
      if (frame.getAttribute('src') !== photo.src) {
        frame.width = photo.width;
        frame.height = photo.height;
        frame.src = photo.src;
      }
      frame.alt = position === 0 ? photo.alt : '';
      if (animateStep) {
        const origin = position + direction;
        const left = [
          'calc(0% - var(--thumb-center))', 'var(--thumb-center)', '50%',
          'calc(100% - var(--thumb-center))', 'calc(100% + var(--thumb-center))',
        ][origin + 2];
        const width = origin === 0 ? 'var(--main-width)' : 'var(--preview-width)';
        frame.animate([{ left, width }, {}], { duration: 280, easing: 'ease-out' });
      }
    });
    for (const button of previews) {
      const step = Number(button.dataset.step);
      button.setAttribute('aria-label', `${step < 0 ? '上一张' : '下一张'}：${photos[wrap(active + step, photos.length)].caption}`);
    }
    caption.textContent = photos[active].caption;
    count.textContent = `${active + 1} / ${photos.length}`;
  }

  function schedule() {
    clearTimeout(timer);
    if (!browsingManually && !motionPreference.matches && inView && !touchStart && !document.hidden && !carousel.querySelector(':focus-visible')) {
      timer = setTimeout(() => {
        show(active + 1);
        schedule();
      }, 6500);
    }
  }

  function stopAutoAdvance() {
    browsingManually = true;
    clearTimeout(timer);
  }

  function selectPhoto(index) {
    stopAutoAdvance();
    show(index);
    status.textContent = `第 ${active + 1} 张，共 ${photos.length} 张。${photos[active].caption}`;
  }

  for (const button of previews) {
    button.addEventListener('click', (event) => {
      if (event.detail && handledTouch) return;
      selectPhoto(active + Number(button.dataset.step));
    });
  }
  stage.addEventListener('keydown', (event) => {
    const next = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: photos.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectPhoto(next);
  });
  carousel.addEventListener('focusin', schedule);
  carousel.addEventListener('focusout', () => queueMicrotask(schedule));
  stage.addEventListener('pointerdown', (event) => {
    handledTouch = false;
    if (event.pointerType === 'touch' && event.isPrimary) {
      touchStart = [event.clientX, event.clientY];
      clearTimeout(timer);
    }
  });
  stage.addEventListener('pointerup', (event) => {
    if (!touchStart || event.pointerType !== 'touch' || !event.isPrimary) return;
    const shiftX = event.clientX - touchStart[0];
    const shiftY = event.clientY - touchStart[1];
    touchStart = undefined;
    const preview = event.target.closest('button[data-step]');
    let step = 0;
    if (Math.abs(shiftX) > 45 && Math.abs(shiftX) > Math.abs(shiftY)) {
      step = shiftX < 0 ? 1 : -1;
    } else if (preview && Math.hypot(shiftX, shiftY) <= 10 && preview.contains(document.elementFromPoint(event.clientX, event.clientY))) {
      step = Number(preview.dataset.step);
    }
    if (step) {
      handledTouch = true;
      selectPhoto(active + step);
    } else {
      schedule();
    }
  });
  stage.addEventListener('pointercancel', () => { touchStart = undefined; schedule(); });
  motionPreference.addEventListener('change', () => {
    if (motionPreference.matches) {
      for (const frame of frames) frame.getAnimations().forEach((animation) => animation.cancel());
    }
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) browsingManually = false;
    schedule();
  });
  observer.observe(stage);
}
