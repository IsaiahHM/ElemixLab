(function () {
  window.ChemLab = window.ChemLab || {};

  document.addEventListener('DOMContentLoaded', () => {
    const viewHome = document.getElementById('view-home');
    const viewLab = document.getElementById('view-lab');
    const viewQuiz = document.getElementById('view-quiz');
    const topNav = document.getElementById('top-nav');
    const navButtons = document.querySelectorAll('[data-nav]');
    const homeDiscoveryBadge = document.getElementById('home-discovery-badge');

    const labCtrl = new window.ChemLab.LabController(viewLab, updateHomeBadges);
    const quizCtrl = new window.ChemLab.QuizController(viewQuiz, {
      onScoreSaved: updateHomeBadges,
      onOpenLab: () => showView('lab')
    });

    function updateHomeBadges() {
      const totalCompounds = window.ChemLab.COMPOUNDS.length;
      const found = labCtrl.getDiscoveredCount();
      if (homeDiscoveryBadge) {
        homeDiscoveryBadge.textContent = `${found} / ${totalCompounds} Compounds Discovered`;
      }
    }

    function showView(name) {
      viewHome.classList.toggle('hidden', name !== 'home');
      viewLab.classList.toggle('hidden', name !== 'lab');
      viewQuiz.classList.toggle('hidden', name !== 'quiz');
      topNav.classList.toggle('on-home', name === 'home');

      navButtons.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.nav === name);
      });

      if (name === 'lab') {
        quizCtrl.cleanup();
        labCtrl.init();
      } else if (name === 'quiz') {
        quizCtrl.openModeSelect();
      } else {
        quizCtrl.cleanup();
      }
      updateHomeBadges();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Top bar navigation
    navButtons.forEach((btn) => {
      btn.addEventListener('click', () => showView(btn.dataset.nav));
    });

    // Home two-option cards
    document.getElementById('card-open-lab').addEventListener('click', () => showView('lab'));
    document.getElementById('card-open-quiz').addEventListener('click', () => showView('quiz'));

    updateHomeBadges();
    showView('home');
  });
})();
