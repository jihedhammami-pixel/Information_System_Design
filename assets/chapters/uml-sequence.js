/* =====================================================================
   Chapter 1 · UML Sequence Diagrams
   Content data (diagrams, quizzes, exercises, in English and French)
   and the chapter's interactive pieces. Shared behaviour lives in
   course.js / seqdiag.js. Static French text is in uml-sequence.fr.js.
   ===================================================================== */
(function () {
  'use strict';
  const { $, $$ } = Course;
  Course.init();
  const T = Course.t;
  const L2 = o => (o && typeof o === 'object' && !Array.isArray(o) && ('en' in o)) ? T(o) : o;

  /* ------------------------------------------------------------------
     Icons
     ------------------------------------------------------------------ */
  const I = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v5h5"/></svg>',
    all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="16" height="16"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="16" height="16"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" width="14" height="14"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ------------------------------------------------------------------
     Player widget: header controls + stage + narration footer.
     Calling it again on the same host rebuilds it (used on language change).
     ------------------------------------------------------------------ */
  function mountPlayer(host, src, opts) {
    opts = opts || {};
    if (host._player) host._player.stop();
    host.classList.add('dia');
    if (!host.classList.contains('panel') && !opts.bare) host.classList.add('panel');
    host.innerHTML = `
      <div class="dia-head">
        <div class="ttl"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(L2(opts.title) || host.dataset.title || 'diagram')}</span></div>
        <div class="ctrls">
          <button class="ctl" type="button" data-a="restart" title="${T('Back to the start', 'Retour au début')}" aria-label="${T('Back to the start', 'Retour au début')}">${I.restart}</button>
          <button class="ctl" type="button" data-a="prev" title="${T('Previous step', 'Étape précédente')}" aria-label="${T('Previous step', 'Étape précédente')}">${I.prev}</button>
          <button class="ctl primary" type="button" data-a="play" aria-label="${T('Play', 'Lecture')}">${I.play}<span>${T('Play', 'Lecture')}</span></button>
          <button class="ctl" type="button" data-a="next" title="${T('Next step', 'Étape suivante')}" aria-label="${T('Next step', 'Étape suivante')}">${I.next}</button>
          <label class="ctl" title="${T('Speed', 'Vitesse')}"><span class="sr-only">${T('Speed', 'Vitesse')}</span><select data-a="speed"><option value="0.6">0.6×</option><option value="1" selected>1×</option><option value="1.6">1.6×</option><option value="2.5">2.5×</option></select></label>
          <button class="ctl" type="button" data-a="all" title="${T('Show the whole diagram', 'Afficher tout le diagramme')}" aria-label="${T('Show the whole diagram', 'Afficher tout le diagramme')}">${I.all}</button>
        </div>
      </div>
      <div class="sd-stage"></div>
      <div class="dia-foot" aria-live="polite"><span class="stepn">${T('ready', 'prêt')}</span><span class="say"></span></div>`;
    const stepn = $('.stepn', host), say = $('.say', host), playBtn = $('[data-a="play"]', host);
    const player = new SeqDiag.Player(host, src, {
      dwell: opts.dwell,
      onStep(i, item, p) {
        const n = p.d.steps.length;
        if (i < 0 || !item) {
          stepn.textContent = i < 0 ? T('ready', 'prêt') : T('done', 'fini');
          say.innerHTML = i < 0 ? (L2(opts.intro) || T('Press <b>Play</b>, or use the arrows to step through one message at a time.', 'Appuyez sur <b>Lecture</b>, ou utilisez les flèches pour avancer message par message.')) : T('Whole diagram shown.', 'Diagramme complet affiché.');
        } else {
          stepn.textContent = (i + 1) + ' / ' + n;
          say.innerHTML = describe(item);
          if (i === n - 1 && opts.xp) Course.award(opts.xp, 10);
        }
        if (opts.onStep) opts.onStep(i, item, p);
      },
      onState(playing) {
        playBtn.innerHTML = (playing ? I.pause : I.play) + `<span>${playing ? T('Pause', 'Pause') : T('Play', 'Lecture')}</span>`;
        playBtn.setAttribute('aria-label', playing ? T('Pause', 'Pause') : T('Play', 'Lecture'));
      }
    });
    host._player = player; host._opts = opts;
    if (!host._bound) {
      host._bound = true;
      host.addEventListener('click', e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const p = host._player, a = b.dataset.a;
        if (a === 'play') { p.play(); if (host._opts.onPlay) host._opts.onPlay(); }
        if (a === 'next') p.next();
        if (a === 'prev') p.prev();
        if (a === 'restart') p.reset();
        if (a === 'all') p.showAll();
      });
      host.addEventListener('change', e => { if (e.target.matches('select[data-a="speed"]')) host._player.speed = parseFloat(e.target.value); });
    }
    return player;
  }
  function describe(item) {
    if (item.destroy) return T(`<b>${esc(item.part.label)}</b> is destroyed. Its lifeline ends here.`, `<b>${esc(item.part.label)}</b> est détruit. Sa ligne de vie s’arrête ici.`);
    const KIND = { sync: T('synchronous call', 'appel synchrone'), async: T('asynchronous message', 'message asynchrone'), return: T('return', 'retour') };
    const kind = item.create ? T('create message', 'message de création') : (item.self ? T('self call', 'appel réflexif') : KIND[item.kind]);
    const base = `<code>${esc(item.from.label)} → ${esc(item.to.label)}</code> ${item.label ? '<b>' + esc(item.label) + '</b>' : ''} <span style="color:var(--muted)">· ${kind}</span>`;
    return item.say ? `${base}<br><span>${esc(item.say)}</span>` : base;
  }

  /* ------------------------------------------------------------------
     Diagram sources, per language. Code-like names stay close in both.
     ------------------------------------------------------------------ */
  const SRCS = {
    anatomy: {
      en: `actor Customer
participant "web : Shop" as Web
database Catalog
Customer -> Web: search("lamp")
Web -> Catalog: query(text)
Catalog --> Web: rows
opt [rows > 20]
Web -> Web: paginate(rows)
end
Web --> Customer: results page
Web ->> Catalog: logSearch(text)`,
      fr: `actor Client
participant "web : Boutique" as Web
database Catalogue
Client -> Web: chercher("lampe")
Web -> Catalogue: requete(texte)
Catalogue --> Web: lignes
opt [lignes > 20]
Web -> Web: paginer(lignes)
end
Web --> Client: page de résultats
Web ->> Catalogue: journaliser(texte)`
    },
    scrub: {
      en: `actor Customer
participant ": Kiosk" as Kiosk
participant ": Kitchen" as Kitchen
Customer -> Kiosk: order(burger)
Kiosk -> Kitchen: cook(burger)
Kitchen --> Kiosk: ready
Kiosk --> Customer: burger
Customer ->> Kiosk: rate(5 stars)`,
      fr: `actor Client
participant ": Borne" as Borne
participant ": Cuisine" as Cuisine
Client -> Borne: commander(burger)
Borne -> Cuisine: cuisiner(burger)
Cuisine --> Borne: prêt
Borne --> Client: burger
Client ->> Borne: noter(5 étoiles)`
    },
    activation: {
      en: `actor User
participant ": Calculator" as Calc
participant ": TaxService" as Tax
@say User calls total(). A bar starts on Calculator: it is now busy.
User -> Calc: total(cart)
@say Calculator calls itself. A second bar stacks on top of the first.
Calc -> Calc: sum(items)
@say Calculator calls TaxService and waits. Both bars are active.
Calc -> Tax: taxFor(42.00)
@say TaxService returns. Its bar ends.
Tax --> Calc: 4.20
@say Calculator returns to the user. Its bar ends too.
Calc --> User: 46.20`,
      fr: `actor Utilisateur
participant ": Calculatrice" as Calc
participant ": ServiceTaxe" as Tax
@say L’utilisateur appelle total(). Une barre démarre sur Calculatrice : elle est occupée.
Utilisateur -> Calc: total(panier)
@say Calculatrice s’appelle elle-même. Une seconde barre s’empile sur la première.
Calc -> Calc: somme(articles)
@say Calculatrice appelle ServiceTaxe et attend. Les deux barres sont actives.
Calc -> Tax: taxe(42.00)
@say ServiceTaxe répond. Sa barre se termine.
Tax --> Calc: 4.20
@say Calculatrice répond à l’utilisateur. Sa barre se termine aussi.
Calc --> Utilisateur: 46.20`
    },
    messages: {
      en: `actor Rider
participant ": RideApp" as App
participant ": Dispatch" as Disp
participant ": Driver" as Driver
@say Synchronous: the app waits for a quote before doing anything else.
Rider -> App: requestRide(from, to)
App -> Disp: quote(route)
@say Return: Dispatch hands the price back on a dashed arrow.
Disp --> App: 12.50
@say Self message: the app applies a promo code to its own state.
App -> App: applyPromo()
@say Asynchronous: the ride offer is pushed to the driver. No one waits.
Disp ->> Driver: offerRide(trip)
App --> Rider: price + ETA`,
      fr: `actor Passager
participant ": AppVTC" as App
participant ": Répartition" as Disp
participant ": Chauffeur" as Driver
@say Synchrone : l’appli attend un devis avant de faire quoi que ce soit.
Passager -> App: demanderCourse(de, à)
App -> Disp: devis(trajet)
@say Retour : Répartition renvoie le prix sur une flèche en pointillés.
Disp --> App: 12,50
@say Message réflexif : l’appli applique un code promo à son propre état.
App -> App: appliquerPromo()
@say Asynchrone : l’offre de course est poussée au chauffeur. Personne n’attend.
Disp ->> Driver: proposerCourse(trajet)
App --> Passager: prix + délai`
    },
    lifecycle: {
      en: `actor User
participant ": AuthService" as Auth
participant ": Session" as Session
User -> Auth: login(email, pw)
create Session
@say A create message. The Session head appears at this height, not at the top.
Auth -> Session: new(user)
Session --> Auth: sessionId
Auth --> User: token
User -> Auth: logout(token)
Auth -> Session: invalidate()
Session --> Auth: ok
destroy Session
Auth --> User: signed out`,
      fr: `actor Utilisateur
participant ": ServiceAuth" as Auth
participant ": Session" as Session
Utilisateur -> Auth: connexion(email, mdp)
create Session
@say Un message de création. La tête de Session apparaît à cette hauteur, pas en haut.
Auth -> Session: new(utilisateur)
Session --> Auth: idSession
Auth --> Utilisateur: jeton
Utilisateur -> Auth: deconnexion(jeton)
Auth -> Session: invalider()
Session --> Auth: ok
destroy Session
Auth --> Utilisateur: déconnecté`
    },
    example: {
      en: `autonumber
actor Customer
boundary ": ShopUI" as UI
control ": Checkout" as Ctl
database Inventory
entity ": Order" as Order
participant ": Payments" as Pay
participant ": Mailer" as Mail
@say The customer presses Pay on the cart page.
Customer -> UI: pay(cart)
@say The page hands the request to the checkout controller and waits for it.
UI -> Ctl: checkout(cart)
@say The controller validates the cart with its own rules. A self call.
Ctl -> Ctl: validate(cart)
loop [for each item]
@say Stock is reserved one cart line at a time. The loop repeats per item.
Ctl -> Inventory: reserve(sku, qty)
@say Inventory confirms each reservation.
Inventory --> Ctl: reserved
end
create Order
@say Only now does an Order object exist. Its head appears at this height.
Ctl -> Order: new(cart)
@say The new order hands its reference back.
Order --> Ctl: order
@say The controller asks Payments to charge the card and blocks until it answers.
Ctl -> Pay: charge(total)
alt [approved]
@say Approved. Payments returns a receipt.
Pay --> Ctl: receipt
@say The order records the payment.
Ctl -> Order: markPaid(receipt)
Order --> Ctl
par
@say In parallel, and without waiting, a receipt email is queued.
Ctl ->> Mail: sendReceipt(order)
and
@say Stock is committed at the same time. These two may happen in either order.
Ctl ->> Inventory: commit(order)
end
@say The controller answers the page with a confirmation.
Ctl --> UI: confirmation
else [declined]
@say Declined. Payments returns an error instead.
Pay --> Ctl: declined
@say The half-made order is cancelled...
Ctl -> Order: cancel()
destroy Order
@say ...and the reserved stock is released, asynchronously.
Ctl ->> Inventory: release(items)
Ctl --> UI: paymentError
end
@say Either way, the page shows the result to the customer.
UI --> Customer: show result`,
      fr: `autonumber
actor Client
boundary ": IHMBoutique" as UI
control ": Paiement" as Ctl
database Stock
entity ": Commande" as Order
participant ": Banque" as Pay
participant ": Mailer" as Mail
@say Le client clique sur Payer depuis la page du panier.
Client -> UI: payer(panier)
@say La page transmet la demande au contrôleur de paiement et l’attend.
UI -> Ctl: valider(panier)
@say Le contrôleur vérifie le panier avec ses propres règles. Un appel réflexif.
Ctl -> Ctl: verifier(panier)
loop [pour chaque article]
@say Le stock est réservé ligne par ligne. La boucle se répète pour chaque article.
Ctl -> Stock: reserver(ref, qte)
@say Le stock confirme chaque réservation.
Stock --> Ctl: réservé
end
create Order
@say C’est seulement maintenant qu’une Commande existe. Sa tête apparaît à cette hauteur.
Ctl -> Order: new(panier)
@say La nouvelle commande renvoie sa référence.
Order --> Ctl: commande
@say Le contrôleur demande à la banque de débiter la carte et bloque jusqu’à la réponse.
Ctl -> Pay: debiter(total)
alt [acceptée]
@say Acceptée. La banque renvoie un reçu.
Pay --> Ctl: reçu
@say La commande enregistre le paiement.
Ctl -> Order: marquerPayee(reçu)
Order --> Ctl
par
@say En parallèle, et sans attendre, un e-mail de reçu est mis en file.
Ctl ->> Mail: envoyerRecu(commande)
and
@say Le stock est validé en même temps. Ces deux actions peuvent se faire dans n’importe quel ordre.
Ctl ->> Stock: valider(commande)
end
@say Le contrôleur répond à la page avec une confirmation.
Ctl --> UI: confirmation
else [refusée]
@say Refusée. La banque renvoie une erreur.
Pay --> Ctl: refusé
@say La commande à moitié créée est annulée...
Ctl -> Order: annuler()
destroy Order
@say ...et le stock réservé est libéré, en asynchrone.
Ctl ->> Stock: liberer(articles)
Ctl --> UI: erreurPaiement
end
@say Dans tous les cas, la page affiche le résultat au client.
UI --> Client: afficher résultat`
    }
  };
  const SRC = name => T(SRCS[name]);

  /* ------------------------------------------------------------------
     3D hero: lifelines as glowing pillars, messages travelling down time,
     plus orbiting wireframe shapes for depth.
     ------------------------------------------------------------------ */
  function hero() {
    const stage = $('#heroStage');
    const fb = $('#heroFallback');
    if (!window.THREE || !stage) {
      fb.style.padding = '20px';
      const box = document.createElement('div'); box.className = 'panel dia'; box.style.margin = 0; box.style.width = '100%';
      fb.appendChild(box);
      const p = mountPlayer(box, SRC('scrub'), { title: 'order.puml' });
      if (!Course.reduced()) setTimeout(() => p.play(), 600);
      return;
    }
    const T3 = THREE;
    let renderer;
    try { renderer = new T3.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { window.THREE = null; return hero(); }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    stage.insertBefore(renderer.domElement, stage.firstChild);
    const scene = new T3.Scene();
    const cam = new T3.PerspectiveCamera(36, 1, 0.1, 100);
    cam.position.set(0, 0.4, 18);
    const world = new T3.Group(); scene.add(world);
    scene.add(new T3.AmbientLight(0xffffff, 0.75));
    const dl = new T3.DirectionalLight(0xffffff, 0.9); dl.position.set(4, 8, 10); scene.add(dl);
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const col = v => new T3.Color(css(v) || '#888');

    Course.onLang(() => labelPlanes.forEach((lp, i) => { const old = lp.material.map; lp.material.map = label(T(NAMES)[i]); lp.material.needsUpdate = true; old.dispose(); }));
    const NAMES = { en: [':Customer', ':Shop', ':Payments', ':Bank'], fr: [':Client', ':Boutique', ':Paiements', ':Banque'] };
    const names = T(NAMES), labelPlanes = [];
    const keys = ['--c-coral', '--c-azure', '--c-violet', '--c-teal'];
    const X = [-4.8, -1.6, 1.6, 4.8];
    const TOP = 3.1, BOT = -4.4;
    const heads = [], lines = [], mats = [];
    function label(text) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const g = c.getContext('2d');
      g.font = '700 60px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff'; g.fillText(text, 256, 68);
      const tx = new T3.CanvasTexture(c); tx.anisotropy = 4;
      return tx;
    }
    X.forEach((x, i) => {
      const m = new T3.MeshStandardMaterial({ color: col(keys[i]), roughness: .35, metalness: .15, transparent: true, opacity: .96 });
      mats.push(m);
      const head = new T3.Mesh(new T3.BoxGeometry(2.6, .82, .82), m);
      head.position.set(x, TOP + .45, 0); world.add(head);
      head.add(new T3.LineSegments(new T3.EdgesGeometry(head.geometry), new T3.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 })));
      const lp = new T3.Mesh(new T3.PlaneGeometry(2.5, .62), new T3.MeshBasicMaterial({ map: label(names[i]), transparent: true }));
      lp.position.z = .42; head.add(lp); labelPlanes.push(lp);
      heads.push(head);
      const g = new T3.BufferGeometry().setFromPoints([new T3.Vector3(x, TOP, 0), new T3.Vector3(x, BOT, 0)]);
      const ln = new T3.Line(g, new T3.LineDashedMaterial({ color: col(keys[i]), dashSize: .16, gapSize: .14, transparent: true, opacity: .8 }));
      ln.computeLineDistances(); world.add(ln); lines.push(ln);
      const glow = new T3.Mesh(new T3.CylinderGeometry(.06, .06, TOP - BOT, 8), new T3.MeshBasicMaterial({ color: col(keys[i]), transparent: true, opacity: .2 }));
      glow.position.set(x, (TOP + BOT) / 2, 0); world.add(glow); lines.push(glow);
    });
    // orbiting wireframe shapes in the chapter colours
    const shapes = [
      [new T3.IcosahedronGeometry(.9, 0), '--c-magenta', [-6.6, 2.2, -2.5]],
      [new T3.TorusGeometry(.7, .22, 10, 28), '--c-amber', [6.8, -2.6, -2]],
      [new T3.OctahedronGeometry(.75, 0), '--c-mint', [6.2, 2.6, -3]],
      [new T3.TorusKnotGeometry(.5, .15, 64, 8), '--c-azure', [-6.4, -2.9, -2.4]]
    ].map(([geo, key, p], i) => {
      const mesh = new T3.Mesh(geo, new T3.MeshBasicMaterial({ color: col(key), wireframe: true, transparent: true, opacity: .55 }));
      mesh.position.set(...p); mesh.userData = { key, base: p, k: i }; scene.add(mesh); return mesh;
    });
    const script = [[0, 1, 's'], [1, 2, 's'], [2, 3, 's'], [3, 2, 'r'], [2, 1, 'r'], [1, 1, 'self'], [1, 0, 'r'], [1, 3, 'a']];
    const kindCol = { s: '--sync', r: '--ret', a: '--async', self: '--c-violet' };
    const msgs = script.map(([a, b, k], i) => {
      const color = col(kindCol[k]);
      const mat = new T3.MeshBasicMaterial({ color, transparent: true });
      const grp = new T3.Group(); world.add(grp);
      const shaft = new T3.Mesh(new T3.BoxGeometry(1, .05, .05), mat); grp.add(shaft);
      const cone = new T3.Mesh(new T3.ConeGeometry(.12, .32, 14), mat); grp.add(cone);
      const pulse = new T3.Mesh(new T3.SphereGeometry(.14, 16, 16), new T3.MeshBasicMaterial({ color, transparent: true }));
      const halo = new T3.Mesh(new T3.SphereGeometry(.34, 16, 16), new T3.MeshBasicMaterial({ color, transparent: true, opacity: .2 }));
      pulse.add(halo); grp.add(pulse);
      const act = new T3.Mesh(new T3.BoxGeometry(.24, 1, .24), new T3.MeshStandardMaterial({ color: col(keys[b]), transparent: true, opacity: .55 }));
      world.add(act);
      return { a, b, k, i, grp, shaft, cone, pulse, mat, act };
    });
    const P = 320, pos = new Float32Array(P * 3);
    for (let i = 0; i < P; i++) { pos[i * 3] = (Math.random() - .5) * 20; pos[i * 3 + 1] = (Math.random() - .5) * 12; pos[i * 3 + 2] = (Math.random() - .5) * 8 - 1; }
    const pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.BufferAttribute(pos, 3));
    const dust = new T3.Points(pg, new T3.PointsMaterial({ size: .06, color: col('--c-azure'), transparent: true, opacity: .6 }));
    scene.add(dust);
    const recolor = () => {
      mats.forEach((m, i) => m.color = col(keys[i]));
      lines.forEach((l, i) => l.material.color = col(keys[Math.floor(i / 2)]));
      msgs.forEach(m => { const c = col(kindCol[m.k]); m.mat.color = c; m.pulse.material.color = c; m.pulse.children[0].material.color = c; m.act.material.color = col(keys[m.b]); });
      shapes.forEach(s => s.material.color = col(s.userData.key));
      dust.material.color = col('--c-azure');
    };
    Course.onTheme(() => setTimeout(recolor, 40));
    const size = () => { const r = stage.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); };
    size(); window.addEventListener('resize', size);
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    window.addEventListener('pointermove', e => { ptr.tx = (e.clientX / window.innerWidth - .5) * 2; ptr.ty = (e.clientY / window.innerHeight - .5) * 2; }, { passive: true });
    let visible = true;
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(loop); }).observe(stage);
    const SPAN = 0.95, CYCLE = script.length * SPAN + 1.2;
    const t0 = performance.now();
    function place(m, t) {
      const local = ((t * .55) % CYCLE) - m.i * SPAN;
      const yy = TOP - .45 - m.i * SPAN;
      const prog = Math.max(0, Math.min(1, local / .75));
      const vis = local > 0;
      const fade = Math.max(0, Math.min(1, (CYCLE - .5 - (t * .55 % CYCLE)) / .6));
      const x1 = X[m.a], x2 = X[m.b];
      m.grp.visible = vis; m.act.visible = vis && m.k !== 'r';
      if (!vis) return;
      m.mat.opacity = fade * (m.k === 'r' ? .7 : 1);
      m.pulse.material.opacity = prog < 1 ? 1 : 0; m.pulse.children[0].material.opacity = prog < 1 ? .25 : 0;
      if (m.k === 'self') {
        const len = 1.1;
        m.shaft.scale.set(len * prog, 1, 1); m.shaft.position.set(x1 + .12 + len * prog / 2, yy, 0);
        m.cone.position.set(x1 + .12 + len * prog, yy - .15, 0); m.cone.rotation.set(0, 0, Math.PI); m.cone.visible = prog >= 1;
        m.pulse.position.set(x1 + .12 + len * prog, yy, 0);
      } else {
        const dir = Math.sign(x2 - x1), Ln = Math.abs(x2 - x1) - .25, cur = Ln * prog;
        m.shaft.scale.set(Math.max(.001, cur), m.k === 'r' ? .7 : 1, m.k === 'r' ? .7 : 1);
        m.shaft.position.set(x1 + dir * (.12 + cur / 2), yy, 0);
        m.cone.position.set(x1 + dir * (.12 + cur), yy, 0); m.cone.rotation.set(0, 0, -dir * Math.PI / 2); m.cone.visible = true;
        m.pulse.position.set(x1 + dir * (.12 + cur), yy, 0);
      }
      const ah = Math.max(.2, (script.length - m.i) * SPAN * .35);
      m.act.scale.y = Math.max(.01, ah * Math.min(1, prog + .1));
      m.act.position.set(x2 + (m.k === 'self' ? .14 : 0), yy - m.act.scale.y / 2, .02);
      m.act.material.opacity = .5 * fade;
    }
    function loop(now) {
      if (!visible) return;
      const t = (now - t0) / 1000;
      ptr.x += (ptr.tx - ptr.x) * .05; ptr.y += (ptr.ty - ptr.y) * .05;
      const sc = Math.min(1, window.scrollY / 700);
      world.rotation.y = -.32 + ptr.x * .45 + Math.sin(t * .25) * .08;
      world.rotation.x = ptr.y * .18 + .06 + sc * .35;
      world.position.y = sc * 1.2;
      heads.forEach((h, i) => { h.position.y = TOP + .45 + Math.sin(t * 1.4 + i) * .06; h.rotation.y = Math.sin(t * .6 + i) * .07; });
      shapes.forEach(s => { const k = s.userData.k, b = s.userData.base; s.rotation.x = t * (.3 + k * .07); s.rotation.y = t * (.4 - k * .05); s.position.y = b[1] + Math.sin(t * .8 + k) * .35; s.position.x = b[0] - ptr.x * .6; });
      msgs.forEach(m => place(m, t));
      dust.rotation.y = t * .02; dust.position.y = Math.sin(t * .3) * .2;
      renderer.render(scene, cam);
      if (!Course.reduced()) requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  /* hero word rotator */
  const ROT = { en: ['who talks to whom', 'in what order', 'who waits, who doesn’t', 'what happens when it fails'], fr: ['qui parle à qui', 'dans quel ordre', 'qui attend, qui n’attend pas', 'ce qui se passe en cas d’échec'] };
  function rotator() {
    const w = $('#rotWord'); if (!w) return;
    let i = 0;
    const show = () => { w.textContent = T(ROT)[i % 4]; w.classList.remove('in'); void w.offsetWidth; w.classList.add('in'); };
    show();
    if (!Course.reduced()) setInterval(() => { i++; show(); }, 2600);
    Course.onLang(show);
  }

  /* ------------------------------------------------------------------
     Creative layer: the page as a sequence diagram (spine + section
     messages), ghost numerals parallax, flip cards.
     ------------------------------------------------------------------ */
  function spine() {
    const secs = $$('section.chap[data-msg]');
    secs.forEach(s => {
      const m = document.createElement('div'); m.className = 'spine-msg'; m.setAttribute('aria-hidden', 'true');
      m.innerHTML = `<span class="sm-lbl">${esc(s.dataset.msg)}</span><span class="sm-line"></span>`;
      s.prepend(m);
    });
    if (!('IntersectionObserver' in window)) { secs.forEach(s => s.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('in'); }), { rootMargin: '0px 0px -30% 0px' });
    secs.forEach(s => io.observe(s));
    const ghosts = $$('.ghost-num');
    let tk = false;
    const par = () => {
      tk = false;
      const vh = window.innerHeight;
      ghosts.forEach(g => { const r = g.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; g.style.transform = `translate3d(0, ${((r.top - vh / 2) * -0.18).toFixed(1)}px, 0)`; });
    };
    if (!Course.reduced()) { window.addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(par); } }, { passive: true }); par(); }
  }
  function flips() {
    $$('#kinds button.flip').forEach(b => {
      b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (on) Course.award('flip:' + $$('#kinds button.flip').indexOf(b), 2); });
    });
  }

  /* ------------------------------------------------------------------
     01 · anatomy with hotspots
     ------------------------------------------------------------------ */
  function anatomy() {
    const stageEl = $('#anatomyStage');
    stageEl.style.position = 'relative';
    const d = SeqDiag.render(stageEl, SRC('anatomy'));
    d.setTime(Infinity);
    const L = d.layout, P = L.parts;
    const msg = i => L.msgs[i];
    const spots = [
      { c: 'var(--c-coral)', t: T('Lifeline head', 'Tête de ligne de vie'), d: T('Names the participant. <code>web : Shop</code> means an object called web, of type Shop.', 'Nomme le participant. <code>web : Boutique</code> désigne un objet nommé web, de type Boutique.'), at: () => [P[1].cx + P[1].w / 2 - 6, P[1].headY + 6], el: () => d.items.find(i => i.type === 'life' && i.part === P[1]).head },
      { c: 'var(--c-teal)', t: T('Lifeline', 'Ligne de vie'), d: T('The dashed line. The participant exists for the whole time it runs.', 'La ligne pointillée. Le participant existe tant qu’elle se poursuit.'), at: () => [P[2].cx, L.bottom - 40], el: () => d.items.find(i => i.type === 'life' && i.part === P[2]).line },
      { c: 'var(--sync)', t: T('Synchronous message', 'Message synchrone'), d: T('Solid line, filled head. The sender waits for an answer.', 'Trait plein, pointe pleine. L’émetteur attend une réponse.'), at: () => [(msg(1).x1 + msg(1).x2) / 2, msg(1).y + 12], el: () => msg(1).g },
      { c: 'var(--c-violet)', t: T('Activation bar', 'Barre d’activation'), d: T('The thin rectangle: the time this participant is busy handling a call.', 'Le fin rectangle : le temps où ce participant traite un appel.'), at: () => [P[1].cx - 14, msg(0).y + 60], el: () => d.items.find(i => i.type === 'act').rect },
      { c: 'var(--ret)', t: T('Return message', 'Message de retour'), d: T('Dashed line, open head. Sends a result back to the caller.', 'Pointillés, pointe ouverte. Renvoie un résultat à l’appelant.'), at: () => [(msg(2).x1 + msg(2).x2) / 2, msg(2).y + 12], el: () => msg(2).g },
      { c: 'var(--f-opt)', t: T('Combined fragment', 'Fragment combiné'), d: T('A frame with an operator in its corner tab. Here <code>opt</code>: run only if the guard is true.', 'Un cadre avec un opérateur dans son onglet. Ici <code>opt</code> : exécuté seulement si la garde est vraie.'), at: () => [L.frags[0].x1 + 4, L.frags[0].y0 + 30], el: () => d.items.find(i => i.type === 'frag').g },
      { c: 'var(--async)', t: T('Asynchronous message', 'Message asynchrone'), d: T('Open head on a solid line. Fire and forget, nobody waits.', 'Pointe ouverte sur trait plein. On envoie et on oublie, personne n’attend.'), at: () => [(msg(5).x1 + msg(5).x2) / 2, msg(5).y + 12], el: () => msg(5).g }
    ];
    const list = $('#hotList'); list.innerHTML = '';
    const svg = d.svg;
    const pins = [];
    spots.forEach((s, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" aria-pressed="false" style="--c:${s.c}"><span class="k">${i + 1}</span><span><b>${s.t}</b><span>${s.d}</span></span></button>`;
      list.appendChild(li);
      const pin = document.createElement('button'); pin.type = 'button'; pin.className = 'hot-pin'; pin.style.setProperty('--c', s.c); pin.textContent = i + 1; pin.setAttribute('aria-label', s.t);
      stageEl.appendChild(pin); pins.push(pin);
      const pick = () => { select(i); Course.award('anat:' + i, 2); };
      $('button', li).addEventListener('click', pick); pin.addEventListener('click', pick);
    });
    function position() {
      const ox = svg.getBoundingClientRect().left - stageEl.getBoundingClientRect().left + stageEl.scrollLeft;
      const oy = svg.getBoundingClientRect().top - stageEl.getBoundingClientRect().top + stageEl.scrollTop;
      spots.forEach((s, i) => { const [x, y] = s.at(); pins[i].style.left = (ox + x + L.shift) + 'px'; pins[i].style.top = (oy + y) + 'px'; });
    }
    function select(i) {
      $$('button', list).forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      pins.forEach((p, j) => p.classList.toggle('on', j === i));
      $$('.hl-target', svg).forEach(n => n.classList.remove('hl-target'));
      const target = spots[i].el(); if (target) target.classList.add('hl-target');
    }
    position(); select(0);
    if (!anatomy._bound) { anatomy._bound = true; window.addEventListener('resize', () => anatomy._pos && anatomy._pos()); }
    anatomy._pos = position;
  }

  /* ------------------------------------------------------------------
     02 · scroll-scrubbed time
     ------------------------------------------------------------------ */
  let scrubD = null;
  function scrub() {
    const wrap = $('#scrub'); const st = $('#scrubStage');
    scrubD = SeqDiag.render(st, SRC('scrub'));
    const big = $('#clockStep'), bar = $('#clockBar'), msgEl = $('#clockMsg');
    if (Course.reduced()) { scrubD.setTime(Infinity); big.textContent = scrubD.steps.length + ' / ' + scrubD.steps.length; bar.style.setProperty('--p', 1); msgEl.textContent = T('All messages shown.', 'Tous les messages sont affichés.'); return; }
    const update = () => {
      const d = scrubD, steps = d.steps;
      const r = wrap.getBoundingClientRect();
      const total = wrap.offsetHeight - window.innerHeight * .75;
      const p = Math.max(0, Math.min(1, (-r.top + window.innerHeight * .25) / Math.max(1, total)));
      const t = d.minT + (d.maxT - d.minT) * p;
      d.setTime(p >= .999 ? Infinity : t);
      const n = steps.filter(s => s.y <= t).length;
      big.textContent = n + ' / ' + steps.length;
      bar.style.setProperty('--p', p);
      const last = steps.filter(s => s.y <= t).pop();
      msgEl.innerHTML = last ? `${esc(last.item.from.label)} → ${esc(last.item.to.label)}<br><b>${esc(last.item.label)}</b>` : T('Nothing has happened yet. Keep scrolling.', 'Rien ne s’est encore passé. Continuez à défiler.');
      if (p > .98) Course.award('scrub', 10);
    };
    if (!scrub._bound) {
      scrub._bound = true;
      let ticking = false;
      window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; scrub._u(); }); } }, { passive: true });
      window.addEventListener('resize', () => scrub._u());
    }
    scrub._u = update;
    update();
  }

  /* ------------------------------------------------------------------
     04 · arrow cards highlight message kinds
     ------------------------------------------------------------------ */
  let msgPlayerHost = null;
  function arrowCards() {
    const cards = $$('#arrowCards .arrow-card');
    cards.forEach(c => c.addEventListener('click', () => {
      const on = c.getAttribute('aria-pressed') !== 'true';
      cards.forEach(x => x.setAttribute('aria-pressed', 'false'));
      if (on) c.setAttribute('aria-pressed', 'true');
      const k = on ? c.dataset.k : null;
      msgPlayerHost._player.d.layout.msgs.forEach(m => {
        const match = !k || (k === 'self' ? m.self : (m.kind === k && !m.self));
        m.g.style.opacity = match ? '' : '0.14';
      });
      if (on) Course.award('arrow:' + c.dataset.k, 2);
    }));
  }

  /* ------------------------------------------------------------------
     06 · fragment lab (trace runner, independent of Player)
     ------------------------------------------------------------------ */
  const FRAG = {
    alt: {
      name: { en: 'Alternatives', fr: 'Alternatives' }, c: 'var(--f-alt)',
      text: { en: 'Exactly one operand runs: the first whose guard is true. Flip the switch and run it again.', fr: 'Exactement un opérande s’exécute : le premier dont la garde est vraie. Basculez l’interrupteur et relancez.' },
      src: { en: `actor Customer
participant ": ATM" as ATM
participant ": Bank" as Bank
Customer -> ATM: withdraw(100)
ATM -> Bank: debit(acct, 100)
alt [balance >= 100]
Bank --> ATM: approved
ATM --> Customer: dispense cash
else [else]
Bank --> ATM: declined
ATM --> Customer: "Insufficient funds"
end`, fr: `actor Client
participant ": DAB" as ATM
participant ": Banque" as Bank
Client -> ATM: retirer(100)
ATM -> Bank: debiter(compte, 100)
alt [solde >= 100]
Bank --> ATM: accepté
ATM --> Client: distribuer billets
else [sinon]
Bank --> ATM: refusé
ATM --> Client: "Solde insuffisant"
end` },
      controls: s => `<label>${T('Balance is at least 100', 'Le solde est d’au moins 100')} <span class="switch"><input type="checkbox" id="fragCond" ${s.cond ? 'checked' : ''}><span></span></span></label>`,
      state: { cond: true },
      trace(L, s) { return L.msgs.filter(m => !m.ops.length || m.ops[0].op === (s.cond ? 0 : 1)); },
      outcome: s => s.cond ? T('Guard [balance >= 100] is true, so the first operand runs and the else operand is skipped.', 'La garde [solde >= 100] est vraie : le premier opérande s’exécute et le sinon est sauté.') : T('The first guard is false, so control falls to [else]. The first operand is skipped.', 'La première garde est fausse : le contrôle passe à [sinon]. Le premier opérande est sauté.')
    },
    opt: {
      name: { en: 'Option', fr: 'Option' }, c: 'var(--f-opt)',
      text: { en: 'A single operand that runs only when its guard holds. Think of an if with no else.', fr: 'Un seul opérande, exécuté seulement si sa garde est vraie. Un « si » sans « sinon ».' },
      src: { en: `actor Customer
participant ": Checkout" as CO
participant ": Coupons" as Coupons
Customer -> CO: placeOrder(cart)
opt [coupon entered]
CO -> Coupons: validate(code)
Coupons --> CO: -10%
end
CO -> CO: computeTotal()
CO --> Customer: total`, fr: `actor Client
participant ": Caisse" as CO
participant ": Coupons" as Coupons
Client -> CO: commander(panier)
opt [code promo saisi]
CO -> Coupons: verifier(code)
Coupons --> CO: -10 %
end
CO -> CO: calculerTotal()
CO --> Client: total` },
      controls: s => `<label>${T('Customer entered a coupon', 'Le client a saisi un code promo')} <span class="switch"><input type="checkbox" id="fragCond" ${s.cond ? 'checked' : ''}><span></span></span></label>`,
      state: { cond: true },
      trace(L, s) { return L.msgs.filter(m => !m.ops.length || s.cond); },
      outcome: s => s.cond ? T('Guard true: the coupon is validated before the total is computed.', 'Garde vraie : le code est vérifié avant le calcul du total.') : T('Guard false: the whole opt frame is skipped.', 'Garde fausse : tout le cadre opt est sauté.')
    },
    loop: {
      name: { en: 'Loop', fr: 'Boucle' }, c: 'var(--f-loop)',
      text: { en: 'The operand repeats while the guard holds. Here it runs once per file. Drag the slider to change how many files there are.', fr: 'L’opérande se répète tant que la garde est vraie. Ici, une fois par fichier. Déplacez le curseur pour changer le nombre de fichiers.' },
      src: { en: `actor User
participant ": Uploader" as Up
participant ": Storage" as St
User -> Up: upload(files)
loop [for each file]
Up -> St: put(file)
St --> Up: url
end
Up -> Up: buildGallery()
Up --> User: gallery`, fr: `actor Utilisateur
participant ": Envoi" as Up
participant ": Stockage" as St
Utilisateur -> Up: envoyer(fichiers)
loop [pour chaque fichier]
Up -> St: deposer(fichier)
St --> Up: url
end
Up -> Up: creerGalerie()
Up --> Utilisateur: galerie` },
      controls: s => `<label for="fragN">${T('Files to upload', 'Fichiers à envoyer')} <b id="fragNv" style="font-family:var(--f-mono)">${s.n}</b></label><input type="range" id="fragN" min="0" max="4" value="${s.n}">`,
      state: { n: 3 },
      trace(L, s) {
        const pre = L.msgs.filter(m => !m.ops.length && m.y < L.frags[0].y0);
        const body = L.msgs.filter(m => m.ops.length);
        const post = L.msgs.filter(m => !m.ops.length && m.y > L.frags[0].y0);
        const out = pre.slice();
        for (let k = 0; k < s.n; k++) body.forEach(m => out.push(Object.assign(Object.create(m), { iter: k + 1 })));
        return out.concat(post);
      },
      outcome: s => s.n === 0 ? T('Zero files: the guard is false on entry, so the body never runs.', 'Zéro fichier : la garde est fausse dès l’entrée, le corps ne s’exécute jamais.') : T(`The body runs ${s.n} time${s.n > 1 ? 's' : ''}. A diagram draws the body once; the frame says it repeats.`, `Le corps s’exécute ${s.n} fois. Le diagramme le dessine une seule fois ; le cadre dit qu’il se répète.`)
    },
    par: {
      name: { en: 'Parallel', fr: 'Parallèle' }, c: 'var(--f-par)',
      text: { en: 'Operands run in parallel. Order inside each operand is kept, but the two can interleave in any way. Run it a few times.', fr: 'Les opérandes s’exécutent en parallèle. L’ordre interne de chacun est conservé, mais ils peuvent s’entrelacer librement. Lancez plusieurs fois.' },
      src: { en: `participant ": Orders" as OS
participant ": Mailer" as Mail
participant ": Warehouse" as WH
OS -> OS: confirm(order)
par
OS -> Mail: sendReceipt()
Mail --> OS: sent
and
OS -> WH: pick(items)
WH --> OS: picked
end`, fr: `participant ": Commandes" as OS
participant ": Mailer" as Mail
participant ": Entrepôt" as WH
OS -> OS: confirmer(commande)
par
OS -> Mail: envoyerRecu()
Mail --> OS: envoyé
and
OS -> WH: preparer(articles)
WH --> OS: préparé
end` },
      controls: () => `<p style="font-size:13.5px;color:var(--muted)">${T('Each run picks a new valid ordering at random.', 'Chaque lancement tire au hasard un nouvel ordre valide.')}</p>`,
      state: {},
      trace(L) {
        const pre = L.msgs.filter(m => !m.ops.length);
        const a = L.msgs.filter(m => m.ops.length && m.ops[0].op === 0), b = L.msgs.filter(m => m.ops.length && m.ops[0].op === 1);
        const out = pre.slice(); let i = 0, j = 0;
        while (i < a.length || j < b.length) { if (j >= b.length || (i < a.length && Math.random() < .5)) out.push(a[i++]); else out.push(b[j++]); }
        return out;
      },
      outcome: (s, tr) => T('This run: ', 'Ce lancement : ') + tr.filter(m => m.ops.length).map(m => m.label).join(' → ') + T('. Any order that keeps each operand\'s own order is valid.', '. Tout ordre qui respecte l’ordre interne de chaque opérande est valide.')
    },
    break: {
      name: { en: 'Break', fr: 'Interruption' }, c: 'var(--f-break)',
      text: { en: 'If the guard holds, the break operand runs and the rest of the enclosing interaction is abandoned.', fr: 'Si la garde est vraie, l’opérande break s’exécute et le reste de l’interaction englobante est abandonné.' },
      src: { en: `actor User
participant ": Login" as Login
participant ": Auth" as Auth
User -> Login: submit(pw)
Login -> Auth: check(pw)
Auth --> Login: result
break [3 failed attempts]
Login --> User: account locked
end
Login -> Login: createSession()
Login --> User: welcome`, fr: `actor Utilisateur
participant ": Connexion" as Login
participant ": Auth" as Auth
Utilisateur -> Login: soumettre(mdp)
Login -> Auth: verifier(mdp)
Auth --> Login: résultat
break [3 échecs]
Login --> Utilisateur: compte bloqué
end
Login -> Login: creerSession()
Login --> Utilisateur: bienvenue` },
      controls: s => `<label>${T('Third failed attempt', 'Troisième échec')} <span class="switch"><input type="checkbox" id="fragCond" ${s.cond ? 'checked' : ''}><span></span></span></label>`,
      state: { cond: false },
      trace(L, s) { const f = L.frags[0]; return L.msgs.filter(m => s.cond ? (m.y < f.y1) : !m.ops.length); },
      outcome: s => s.cond ? T('Guard true: the account is locked and nothing after the break frame happens.', 'Garde vraie : le compte est bloqué et rien après le cadre break ne se produit.') : T('Guard false: the break frame is skipped and login continues normally.', 'Garde fausse : le cadre break est sauté et la connexion continue normalement.')
    }
  };
  let fragLoad = null, fragCur = 'alt';
  function fragLab() {
    const host = $('[data-player="fragment"]');
    const side = $('#fragSide');
    host.innerHTML = `<div class="dia-head"><div class="ttl"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span id="fragTtl">alt.puml</span></div><div class="ctrls"><button class="ctl" type="button" id="fragReset">${I.restart}<span>${T('Reset', 'Réinitialiser')}</span></button><button class="ctl primary" type="button" id="fragRun">${I.play}<span>${T('Run', 'Lancer')}</span></button></div></div><div class="sd-stage"></div><div class="dia-foot" aria-live="polite"><span class="stepn" id="fragStep">${T('ready', 'prêt')}</span><span class="say" id="fragSay"></span></div>`;
    const stageEl = $('.sd-stage', host);
    let d, run = 0;
    const states = fragLab._states || (fragLab._states = {});
    Object.keys(FRAG).forEach(k => { if (!states[k]) states[k] = Object.assign({}, FRAG[k].state); });
    function load(k) {
      fragCur = k; run++;
      const F = FRAG[k];
      d = SeqDiag.render(stageEl, T(F.src)); d.setTime(Infinity);
      $('#fragTtl').textContent = k + '.puml';
      side.innerHTML = `<h4><span class="tag" style="--c:${F.c}"><i></i>${k}</span>${T(F.name)}</h4><p>${T(F.text)}</p><div class="ctrl-box">${F.controls(states[k])}</div><div class="outcome" id="fragOut"></div>`;
      const cb = $('#fragCond', side); if (cb) cb.addEventListener('change', () => { states[k].cond = cb.checked; go(); });
      const rg = $('#fragN', side); if (rg) rg.addEventListener('input', () => { states[k].n = +rg.value; $('#fragNv').textContent = rg.value; preview(); });
      $('#fragStep').textContent = T('ready', 'prêt'); $('#fragSay').textContent = T('Press Run to execute this scenario.', 'Appuyez sur Lancer pour exécuter ce scénario.');
      preview();
    }
    function preview() {
      const F = FRAG[fragCur];
      const tr = F.trace(d.layout, states[fragCur]);
      const ids = new Set(tr.map(m => m.g));
      d.layout.msgs.forEach(m => { m.g.classList.toggle('sd-skip', !ids.has(m.g)); m.g.classList.remove('sd-visited'); });
      const out = $('#fragOut'); if (out) out.textContent = F.outcome(states[fragCur], tr);
      return tr;
    }
    async function go() {
      const my = ++run;
      const tr = preview();
      d.layout.msgs.forEach(m => m.g.classList.add('sd-pending'));
      Course.award('frag:' + fragCur, 5);
      for (let i = 0; i < tr.length; i++) {
        if (my !== run) return;
        const m = tr[i];
        $('#fragStep').textContent = (i + 1) + ' / ' + tr.length;
        $('#fragSay').innerHTML = (m.iter ? `<b>${T('Iteration', 'Itération')} ${m.iter}</b> · ` : '') + describe(m);
        m.g.classList.add('sd-flying');
        d._cancel = false;
        if (!Course.reduced()) await d.travel(m, Math.max(380, Math.min(800, m.pathEl.getTotalLength() * 2)));
        if (my !== run) return;
        m.g.classList.remove('sd-flying', 'sd-pending');
        m.g.classList.add('sd-visited');
        await new Promise(r => setTimeout(r, Course.reduced() ? 0 : 280));
      }
      $('#fragStep').textContent = T('done', 'fini');
      $('#fragSay').textContent = FRAG[fragCur].outcome(states[fragCur], tr);
      d.layout.msgs.forEach(m => m.g.classList.remove('sd-pending'));
    }
    $('#fragRun', host).addEventListener('click', go);
    $('#fragReset', host).addEventListener('click', () => load(fragCur));
    if (!fragLab._bound) {
      fragLab._bound = true;
      $$('#fragTabs button').forEach(b => b.addEventListener('click', () => {
        $$('#fragTabs button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
        fragLoad(b.dataset.f);
      }));
    }
    fragLoad = load;
    load(fragCur);
  }

  /* ------------------------------------------------------------------
     07 · lab
     ------------------------------------------------------------------ */
  const PRESETS = [
    [{ en: 'Hello, sequence', fr: 'Bonjour, séquence' }, { en: `actor Alice
participant Bob
Alice -> Bob: hello()
Bob --> Alice: hi!`, fr: `actor Alice
participant Bob
Alice -> Bob: bonjour()
Bob --> Alice: salut !` }],
    [{ en: 'Activation and self calls', fr: 'Activation et appels réflexifs' }, SRCS.activation],
    [{ en: 'All message kinds', fr: 'Tous les types de messages' }, SRCS.messages],
    [{ en: 'Create and destroy', fr: 'Création et destruction' }, SRCS.lifecycle],
    [{ en: 'alt: ATM withdrawal', fr: 'alt : retrait au DAB' }, FRAG.alt.src],
    [{ en: 'loop: file upload', fr: 'loop : envoi de fichiers' }, FRAG.loop.src],
    [{ en: 'par: order fulfilment', fr: 'par : préparation de commande' }, FRAG.par.src],
    [{ en: 'Notes and autonumber', fr: 'Notes et numérotation' }, { en: `autonumber
actor Dev
participant ": CI" as CI
database Registry
note over Dev,CI: push triggers a build
Dev ->> CI: push(main)
CI -> CI: runTests()
alt [tests pass]
CI -> Registry: publish(image)
Registry --> CI: digest
else [tests fail]
CI ->> Dev: notifyFailure()
end`, fr: `autonumber
actor Dev
participant ": CI" as CI
database Registre
note over Dev,CI: un push lance un build
Dev ->> CI: push(main)
CI -> CI: lancerTests()
alt [tests OK]
CI -> Registre: publier(image)
Registre --> CI: empreinte
else [tests KO]
CI ->> Dev: signalerEchec()
end` }],
    [{ en: 'Full checkout (worked example)', fr: 'Paiement complet (exemple guidé)' }, SRCS.example]
  ];
  function editor(textarea, gutter, errs, onChange) {
    const paint = () => {
      const n = textarea.value.split('\n').length;
      gutter.innerHTML = Array.from({ length: n }, (_, i) => `<div>${i + 1}</div>`).join('');
      gutter.scrollTop = textarea.scrollTop;
    };
    let tm;
    textarea.addEventListener('input', () => { paint(); clearTimeout(tm); tm = setTimeout(onChange, 220); });
    textarea.addEventListener('scroll', () => { gutter.scrollTop = textarea.scrollTop; });
    textarea.addEventListener('keydown', e => {
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const s = textarea.selectionStart, en = textarea.selectionEnd;
        textarea.value = textarea.value.slice(0, s) + '  ' + textarea.value.slice(en);
        textarea.selectionStart = textarea.selectionEnd = s + 2; paint(); onChange();
      }
    });
    return { paint, showErrors(list) {
      errs.innerHTML = list.length ? list.map(e => `<li>${e.line ? T('Line ', 'Ligne ') + e.line + ' : ' : ''}${esc(e.msg)}</li>`).join('') : `<li class="ok">${T('Diagram is valid.', 'Le diagramme est valide.')}</li>`;
    } };
  }
  let labApi = null;
  function lab() {
    const sel = $('#labPreset'), ta = $('#labSrc');
    const host = $('[data-player="lab"]');
    let player, lastPreset = 1, edited = false;
    const fillSel = () => { sel.innerHTML = ''; PRESETS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = T(p[0]); sel.appendChild(o); }); sel.value = lastPreset; };
    const mount = src => { player = mountPlayer(host, src, { bare: true, title: { en: 'live preview', fr: 'aperçu en direct' }, onPlay: () => { Course.markDone('lab'); Course.award('lab:play', 5); } }); return player.d; };
    const ed = editor(ta, $('#labPanel .gutter'), $('#labErrs'), () => {
      edited = true;
      const was = player.playing;
      const d = player.load(ta.value); ed.showErrors(d.errors);
      if (was) player.play();
      Course.markDone('lab');
    });
    const set = i => { lastPreset = i; edited = false; ta.value = T(PRESETS[i][1]); ed.paint(); ed.showErrors(mount(ta.value).errors); };
    fillSel();
    sel.addEventListener('change', () => set(+sel.value));
    set(1);
    $('#labCopy').addEventListener('click', () => {
      const done = () => Course.toast(T('Diagram text copied', 'Texte du diagramme copié'));
      const fallback = () => { ta.select(); Course.toast(T('Press Ctrl+C or Cmd+C to copy', 'Appuyez sur Ctrl+C ou Cmd+C pour copier')); };
      if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(done, fallback); else fallback();
    });
    labApi = { relang() { fillSel(); if (!edited) set(lastPreset); else { ed.showErrors(mount(ta.value).errors); } } };
  }

  /* ------------------------------------------------------------------
     08 · worked example with beats
     ------------------------------------------------------------------ */
  function example() {
    const beats = $('#beats'); beats.innerHTML = '';
    const host = $('[data-player="example"]');
    const player = mountPlayer(host, SRC('example'), {
      bare: true, dwell: 700, xp: 'example:end',
      intro: { en: 'Press <b>Play</b> for the narrated run, or select any step in the list.', fr: 'Appuyez sur <b>Lecture</b> pour la version narrée, ou choisissez une étape dans la liste.' },
      onStep(i, item, p) {
        $$('li', beats).forEach((li, j) => { li.classList.toggle('on', j === i); li.classList.toggle('past', j < i); });
        const on = $$('li', beats)[i];
        if (on && p.playing) { const box = beats.parentElement; box.scrollTo({ top: on.offsetTop - box.clientHeight / 2, behavior: 'smooth' }); }
        if (i >= p.d.steps.length - 1) Course.markDone('example');
      }
    });
    player.d.steps.forEach((s, i) => {
      const li = document.createElement('li'); li.tabIndex = 0;
      const it = s.item;
      li.innerHTML = it.destroy ? `<span>${T(`<b>${esc(it.part.label)}</b> is destroyed.`, `<b>${esc(it.part.label)}</b> est détruite.`)}</span>` : `<span>${esc(it.say || (it.from.label + ' → ' + it.to.label + ': ' + it.label))}</span>`;
      const go = () => { const p = host._player; p.stop(); p.d._cancel = false; p.goto(i, true); };
      li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      beats.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------
     09 · mistakes
     ------------------------------------------------------------------ */
  const MIST = [
    [{ en: 'Solid line for a return', fr: 'Trait plein pour un retour' }, { en: 'A return is always <b>dashed</b> with an open head. A solid line reads as a new call in the opposite direction.', fr: 'Un retour est toujours <b>en pointillés</b> avec une pointe ouverte. Un trait plein se lit comme un nouvel appel dans l’autre sens.' },
      `<path class="s" d="M150 40H40" stroke="var(--ret)" stroke-width="2"/><path class="s" d="M50 34l-10 6 10 6" stroke="var(--ret)" stroke-width="2"/>`,
      `<path class="s d" d="M150 40H40" stroke="var(--ret)" stroke-width="2"/><path class="s" d="M50 34l-10 6 10 6" stroke="var(--ret)" stroke-width="2"/>`],
    [{ en: 'Filled head on an event', fr: 'Pointe pleine sur un événement' }, { en: 'A notification nobody waits for is <b>asynchronous</b>: open arrowhead. A filled head promises the sender blocks.', fr: 'Une notification que personne n’attend est <b>asynchrone</b> : pointe ouverte. Une pointe pleine annonce que l’émetteur bloque.' },
      `<path class="s" d="M40 40H150" stroke="var(--async)" stroke-width="2"/><path d="M160 40l-12-6v12z" fill="var(--async)"/>`,
      `<path class="s" d="M40 40H158" stroke="var(--async)" stroke-width="2"/><path class="s" d="M148 34l10 6-10 6" stroke="var(--async)" stroke-width="2"/>`],
    [{ en: 'Messages after destruction', fr: 'Messages après la destruction' }, { en: 'Once an object has its <b>X</b>, nothing can be sent to it. Move the destroy below the last message.', fr: 'Une fois l’objet marqué d’un <b>X</b>, on ne peut plus rien lui envoyer. Placez la destruction sous le dernier message.' },
      `<path class="s d" d="M140 8V44"/><path d="M132 36l16 16M148 36l-16 16" stroke="var(--destroy)" stroke-width="3"/><path class="s" d="M40 70H132" stroke="var(--sync)" stroke-width="2"/><path d="M140 70l-10-5v10z" fill="var(--sync)"/>`,
      `<path class="s d" d="M140 8V64"/><path class="s" d="M40 30H132" stroke="var(--sync)" stroke-width="2"/><path d="M140 30l-10-5v10z" fill="var(--sync)"/><path d="M132 60l16 16M148 60l-16 16" stroke="var(--destroy)" stroke-width="3"/>`],
    [{ en: 'alt without guards', fr: 'alt sans gardes' }, { en: 'Every operand of an <b>alt</b> needs a guard, and the guards must not overlap. Use <code>[else]</code> for the remainder.', fr: 'Chaque opérande d’un <b>alt</b> a besoin d’une garde, sans chevauchement. Utilisez <code>[sinon]</code> pour le reste.' },
      `<rect x="20" y="8" width="160" height="70" rx="5" fill="none" stroke="var(--f-alt)" stroke-width="1.5"/><path d="M20 44h160" stroke="var(--f-alt)" stroke-dasharray="5 4"/><path d="M20 14a6 6 0 0 1 6-6h22v12l-7 7H20z" fill="var(--f-alt)"/>`,
      `<rect x="20" y="8" width="160" height="70" rx="5" fill="none" stroke="var(--f-alt)" stroke-width="1.5"/><path d="M20 44h160" stroke="var(--f-alt)" stroke-dasharray="5 4"/><path d="M20 14a6 6 0 0 1 6-6h22v12l-7 7H20z" fill="var(--f-alt)"/><text x="56" y="22" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--f-alt)">[paid]</text><text x="28" y="60" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--f-alt)">[else]</text>`],
    [{ en: 'Time flowing upwards', fr: 'Le temps qui remonte' }, { en: 'Arrows are horizontal and later messages sit <b>lower</b>. A reply drawn above its call breaks the reading order.', fr: 'Les flèches sont horizontales et les messages suivants sont <b>plus bas</b>. Une réponse dessinée au-dessus de son appel casse l’ordre de lecture.' },
      `<path class="s" d="M40 60H150" stroke="var(--sync)" stroke-width="2"/><path d="M158 60l-10-5v10z" fill="var(--sync)"/><path class="s d" d="M158 24H48" stroke="var(--ret)" stroke-width="2"/><path class="s" d="M56 18l-8 6 8 6" stroke="var(--ret)" stroke-width="2"/>`,
      `<path class="s" d="M40 24H150" stroke="var(--sync)" stroke-width="2"/><path d="M158 24l-10-5v10z" fill="var(--sync)"/><path class="s d" d="M158 60H48" stroke="var(--ret)" stroke-width="2"/><path class="s" d="M56 54l-8 6 8 6" stroke="var(--ret)" stroke-width="2"/>`],
    [{ en: 'One diagram for everything', fr: 'Un seul diagramme pour tout' }, { en: 'A sequence diagram shows <b>one scenario</b>. If it needs more than about 7 lifelines or 3 levels of nesting, split it and link the parts with a <code>ref</code> frame.', fr: 'Un diagramme de séquence montre <b>un seul scénario</b>. Au-delà d’environ 7 lignes de vie ou 3 niveaux d’imbrication, découpez-le et reliez les parties avec un cadre <code>ref</code>.' },
      `<g class="s d">${[20, 45, 70, 95, 120, 145, 170].map(x => `<path d="M${x} 10V78"/>`).join('')}</g><path class="s" d="M20 30H170M45 46H145M20 62H120" stroke="var(--sync)" stroke-width="1.4"/>`,
      `<rect x="30" y="20" width="140" height="44" rx="5" fill="none" stroke="var(--c-violet)" stroke-width="1.5"/><path d="M30 26a6 6 0 0 1 6-6h22v12l-7 7H30z" fill="var(--c-violet)"/><text x="35" y="31" font-size="9" font-weight="700" font-family="JetBrains Mono, monospace" fill="#fff">ref</text><text x="100" y="50" text-anchor="middle" font-size="11" font-family="JetBrains Mono, monospace" fill="var(--ink)">Pay by card</text>`]
  ];
  function mistakes() {
    const g = $('#mistakeGrid'); g.innerHTML = '';
    MIST.forEach(([t, d, bad, good]) => {
      const c = document.createElement('div'); c.className = 'panel dd spot';
      c.innerHTML = `<div class="dd-top"><div class="bad"><div class="lbl">✕ ${T('AVOID', 'À ÉVITER')}</div><svg viewBox="0 0 200 86" aria-hidden="true">${bad}</svg></div><div class="good"><div class="lbl">✓ ${T('PREFER', 'À PRÉFÉRER')}</div><svg viewBox="0 0 200 86" aria-hidden="true">${good}</svg></div></div><p><b style="color:var(--ink)">${T(t)}.</b> ${T(d)}</p>`;
      g.appendChild(c);
    });
  }

  /* ------------------------------------------------------------------
     10 · exercises (participant names stay in English in both languages,
     because the self-checks look for them)
     ------------------------------------------------------------------ */
  const EX = [
    {
      lvl: 1, tier: { en: 'WARM-UP', fr: 'ÉCHAUFFEMENT' }, g: 'var(--g-fresh)', title: { en: 'Order a coffee', fr: 'Commander un café' },
      brief: { en: 'A <b>Customer</b> (an actor) orders a latte from a <b>Barista</b>. The customer waits until the barista hands the latte back.', fr: 'Un <b>Customer</b> (un acteur) commande un latte à un <b>Barista</b>. Le client attend que le barista lui tende le latte.' },
      starter: { en: `' Declare the two participants, then add two messages
actor Customer
participant Barista
`, fr: `' Déclarez les deux participants, puis ajoutez deux messages
actor Customer
participant Barista
` },
      checks: [
        [{ en: 'Customer is drawn as an actor', fr: 'Customer est dessiné comme un acteur' }, q => q.kindOf('Customer') === 'actor'],
        [{ en: 'Customer sends a synchronous order to Barista', fr: 'Customer envoie une commande synchrone à Barista' }, q => q.msg('Customer', 'Barista', 'sync')],
        [{ en: 'Barista returns the drink to Customer', fr: 'Barista renvoie la boisson à Customer' }, q => q.msg('Barista', 'Customer', 'return')]
      ],
      hint: { en: 'A blocking call uses <code>-&gt;</code>. The reply uses <code>--&gt;</code>.', fr: 'Un appel bloquant utilise <code>-&gt;</code>. La réponse utilise <code>--&gt;</code>.' },
      solution: `actor Customer
participant Barista
Customer -> Barista: order(latte)
Barista --> Customer: latte`,
      why: { en: 'The customer waits, so the order is synchronous (filled head). The latte comes back on a dashed return arrow, which ends the barista\'s activation.', fr: 'Le client attend, donc la commande est synchrone (pointe pleine). Le latte revient sur une flèche de retour en pointillés, qui termine l’activation du barista.' }
    },
    {
      lvl: 2, tier: { en: 'BASIC', fr: 'BASE' }, g: 'var(--g-cool)', title: { en: 'Sign in through a form', fr: 'Se connecter via un formulaire' },
      brief: { en: 'A <b>User</b> submits email and password on a <b>LoginPage</b> (a boundary). The page asks an <b>AuthService</b> to verify the credentials and waits. AuthService answers <code>ok</code>, and the page shows the dashboard to the user.', fr: 'Un <b>User</b> envoie e-mail et mot de passe sur une <b>LoginPage</b> (une frontière). La page demande à un <b>AuthService</b> de vérifier les identifiants et attend. AuthService répond <code>ok</code>, puis la page affiche le tableau de bord.' },
      starter: { en: `actor User
boundary LoginPage
participant AuthService
`, fr: `actor User
boundary LoginPage
participant AuthService
` },
      checks: [
        [{ en: 'LoginPage is a boundary', fr: 'LoginPage est une frontière' }, q => q.kindOf('LoginPage') === 'boundary'],
        [{ en: 'User calls LoginPage', fr: 'User appelle LoginPage' }, q => q.msg('User', 'LoginPage', 'sync')],
        [{ en: 'LoginPage calls AuthService synchronously', fr: 'LoginPage appelle AuthService en synchrone' }, q => q.msg('LoginPage', 'AuthService', 'sync')],
        [{ en: 'AuthService returns to LoginPage', fr: 'AuthService répond à LoginPage' }, q => q.msg('AuthService', 'LoginPage', 'return')],
        [{ en: 'LoginPage returns to User', fr: 'LoginPage répond à User' }, q => q.msg('LoginPage', 'User', 'return')]
      ],
      hint: { en: 'Four messages in total. Calls go left to right, returns come back right to left, in reverse order.', fr: 'Quatre messages en tout. Les appels vont de gauche à droite, les retours reviennent de droite à gauche, dans l’ordre inverse.' },
      solution: `actor User
boundary LoginPage
participant AuthService
User -> LoginPage: submit(email, pw)
LoginPage -> AuthService: verify(email, pw)
AuthService --> LoginPage: ok
LoginPage --> User: dashboard`,
      why: { en: 'Returns unwind in the reverse order of the calls, like a call stack. The activation bars nest: AuthService\'s bar sits inside the time LoginPage is busy.', fr: 'Les retours se déroulent dans l’ordre inverse des appels, comme une pile. Les barres s’imbriquent : celle d’AuthService tient dans le temps où LoginPage est occupée.' }
    },
    {
      lvl: 3, tier: { en: 'BASIC+', fr: 'BASE+' }, g: 'var(--g-warm)', title: { en: 'Welcome email, no waiting', fr: 'E-mail de bienvenue, sans attendre' },
      brief: { en: 'When a <b>User</b> signs up, <b>App</b> saves the account in a <b>DB</b> (a database) and waits for it. Then it asks a <b>Mailer</b> to send a welcome email <em>without waiting</em>, and immediately tells the user to check their inbox.', fr: 'Quand un <b>User</b> s’inscrit, <b>App</b> enregistre le compte dans une <b>DB</b> (base de données) et attend. Puis elle demande à un <b>Mailer</b> d’envoyer un e-mail de bienvenue <em>sans attendre</em>, et invite aussitôt l’utilisateur à consulter sa boîte.' },
      starter: { en: `actor User
participant App
database DB
participant Mailer
`, fr: `actor User
participant App
database DB
participant Mailer
` },
      checks: [
        [{ en: 'DB is a database', fr: 'DB est une base de données' }, q => q.kindOf('DB') === 'database'],
        [{ en: 'App saves to DB synchronously', fr: 'App enregistre dans DB en synchrone' }, q => q.msg('App', 'DB', 'sync')],
        [{ en: 'DB returns to App', fr: 'DB répond à App' }, q => q.msg('DB', 'App', 'return')],
        [{ en: 'App sends an asynchronous message to Mailer', fr: 'App envoie un message asynchrone à Mailer' }, q => q.msg('App', 'Mailer', 'async')],
        [{ en: 'Mailer does not reply to App', fr: 'Mailer ne répond pas à App' }, q => !q.msg('Mailer', 'App')],
        [{ en: 'App replies to User', fr: 'App répond à User' }, q => q.msg('App', 'User', 'return')]
      ],
      hint: { en: 'Use <code>-&gt;&gt;</code> for the email. Fire and forget means no return arrow from Mailer.', fr: 'Utilisez <code>-&gt;&gt;</code> pour l’e-mail. « Envoyer et oublier » signifie pas de flèche de retour depuis Mailer.' },
      solution: `actor User
participant App
database DB
participant Mailer
User -> App: signUp(email)
App -> DB: insert(account)
DB --> App: id
App ->> Mailer: sendWelcome(email)
App --> User: "Check your inbox"`,
      why: { en: 'The open arrowhead on the Mailer message says the app does not block. That is why the reply to the user can come straight after, before the email has been sent.', fr: 'La pointe ouverte du message vers Mailer dit que l’appli ne bloque pas. C’est pourquoi la réponse à l’utilisateur peut arriver tout de suite, avant même l’envoi de l’e-mail.' }
    },
    {
      lvl: 4, tier: { en: 'INTERMEDIATE', fr: 'INTERMÉDIAIRE' }, g: 'var(--g-dusk)', title: { en: 'Cart with free shipping', fr: 'Panier et livraison offerte' },
      brief: { en: 'A <b>Shopper</b> adds an item to a <b>Cart</b>. The cart recalculates its own total. <em>Only if</em> the total is over 50, the cart also applies free shipping to itself. Finally it returns the total to the shopper.', fr: 'Un <b>Shopper</b> ajoute un article à un <b>Cart</b>. Le panier recalcule son propre total. <em>Seulement si</em> le total dépasse 50, il s’applique aussi la livraison offerte. Enfin il renvoie le total à l’acheteur.' },
      starter: { en: `actor Shopper
participant Cart
`, fr: `actor Shopper
participant Cart
` },
      checks: [
        [{ en: 'Shopper calls Cart', fr: 'Shopper appelle Cart' }, q => q.msg('Shopper', 'Cart', 'sync')],
        [{ en: 'Cart calls itself (self message)', fr: 'Cart s’appelle lui-même (message réflexif)' }, q => q.msg('Cart', 'Cart')],
        [{ en: 'An opt fragment is used', fr: 'Un fragment opt est utilisé' }, q => q.frag('opt').length > 0],
        [{ en: 'The opt fragment has a guard', fr: 'Le fragment opt a une garde' }, q => q.frag('opt').some(f => f.guard)],
        [{ en: 'A self message is inside the opt', fr: 'Un message réflexif est dans le opt' }, q => q.msgInside('opt', 'Cart', 'Cart')],
        [{ en: 'Cart returns the total to Shopper', fr: 'Cart renvoie le total à Shopper' }, q => q.msg('Cart', 'Shopper', 'return')]
      ],
      hint: { en: '<code>opt [total &gt; 50]</code> … <code>end</code> wraps the conditional self call.', fr: '<code>opt [total &gt; 50]</code> … <code>end</code> entoure l’appel réflexif conditionnel.' },
      solution: `actor Shopper
participant Cart
Shopper -> Cart: add(item)
Cart -> Cart: recalcTotal()
opt [total > 50]
Cart -> Cart: applyFreeShipping()
end
Cart --> Shopper: total`,
      why: { en: 'Self messages stack a nested activation on the cart. opt fits because there is no else branch: free shipping either happens or does not.', fr: 'Les messages réflexifs empilent une activation imbriquée sur le panier. opt convient car il n’y a pas de sinon : la livraison offerte s’applique ou non.' }
    },
    {
      lvl: 5, tier: { en: 'INTERMEDIATE+', fr: 'INTERMÉDIAIRE+' }, g: 'var(--g-warm)', title: { en: 'ATM: approved or declined', fr: 'DAB : accepté ou refusé' },
      brief: { en: 'A <b>Customer</b> asks an <b>ATM</b> to withdraw 100. The ATM asks the <b>Bank</b> to debit the account. If the balance is enough, the bank approves and the ATM dispenses cash. Otherwise the bank declines and the ATM shows an error.', fr: 'Un <b>Customer</b> demande à un <b>ATM</b> de retirer 100. Le DAB demande à la <b>Bank</b> de débiter le compte. Si le solde suffit, la banque accepte et le DAB distribue les billets. Sinon la banque refuse et le DAB affiche une erreur.' },
      starter: { en: `actor Customer
participant ATM
participant Bank
`, fr: `actor Customer
participant ATM
participant Bank
` },
      checks: [
        [{ en: 'ATM calls Bank synchronously', fr: 'ATM appelle Bank en synchrone' }, q => q.msg('ATM', 'Bank', 'sync')],
        [{ en: 'An alt fragment is used', fr: 'Un fragment alt est utilisé' }, q => q.frag('alt').length > 0],
        [{ en: 'The alt has two operands (uses else)', fr: 'Le alt a deux opérandes (avec else)' }, q => q.fragBranches('alt') >= 2],
        [{ en: 'Every alt operand has a guard', fr: 'Chaque opérande du alt a une garde' }, q => q.model.stmts.filter(s => s.type === 'fragStart' && s.kind === 'alt').every(s => s.guard) && q.model.stmts.filter(s => s.type === 'fragSep').every(s => s.guard)],
        [{ en: 'Bank replies to ATM inside the alt', fr: 'Bank répond à ATM dans le alt' }, q => q.msgInside('alt', 'Bank', 'ATM', 'return')],
        [{ en: 'Customer gets a reply inside the alt', fr: 'Customer reçoit une réponse dans le alt' }, q => q.msgInside('alt', 'ATM', 'Customer')]
      ],
      hint: { en: '<code>alt [balance &gt;= 100]</code> … <code>else [else]</code> … <code>end</code>. Each operand has its own reply from the bank.', fr: '<code>alt [solde &gt;= 100]</code> … <code>else [sinon]</code> … <code>end</code>. Chaque opérande a sa propre réponse de la banque.' },
      solution: `actor Customer
participant ATM
participant Bank
Customer -> ATM: withdraw(100)
ATM -> Bank: debit(acct, 100)
alt [balance >= 100]
Bank --> ATM: approved
ATM --> Customer: cash
else [else]
Bank --> ATM: declined
ATM --> Customer: "Insufficient funds"
end`,
      why: { en: 'Two mutually exclusive outcomes with guards that cover every case: that is exactly alt. Each operand ends both activations on its own.', fr: 'Deux issues mutuellement exclusives, avec des gardes qui couvrent tous les cas : c’est exactement alt. Chaque opérande termine lui-même les deux activations.' }
    },
    {
      lvl: 6, tier: { en: 'ADVANCED', fr: 'AVANCÉ' }, g: 'var(--g-cool)', title: { en: 'Thumbnails, one worker per photo', fr: 'Miniatures, un ouvrier par photo' },
      brief: { en: 'An <b>Uploader</b> processes a batch of photos. For each photo it <b>creates</b> a new <b>Thumbnailer</b>, asks it to resize the photo and waits for the thumbnail, then <b>destroys</b> the thumbnailer. After the loop it reports <code>done</code> to the <b>User</b> who started the upload.', fr: 'Un <b>Uploader</b> traite un lot de photos. Pour chaque photo il <b>crée</b> un nouveau <b>Thumbnailer</b>, lui demande de redimensionner la photo, attend la miniature, puis <b>détruit</b> le Thumbnailer. Après la boucle il annonce <code>done</code> au <b>User</b> qui a lancé l’envoi.' },
      starter: { en: `actor User
participant Uploader
participant Thumbnailer
`, fr: `actor User
participant Uploader
participant Thumbnailer
` },
      checks: [
        [{ en: 'User starts the upload', fr: 'User lance l’envoi' }, q => q.msg('User', 'Uploader', 'sync')],
        [{ en: 'A loop fragment is used', fr: 'Un fragment loop est utilisé' }, q => q.frag('loop').length > 0],
        [{ en: 'Thumbnailer is created', fr: 'Thumbnailer est créé' }, q => q.created('Thumbnailer')],
        [{ en: 'resize is called inside the loop', fr: 'resize est appelé dans la boucle' }, q => q.msgInside('loop', 'Uploader', 'Thumbnailer', 'sync')],
        [{ en: 'Thumbnailer is destroyed', fr: 'Thumbnailer est détruit' }, q => q.destroyed('Thumbnailer')],
        [{ en: 'Uploader reports back to User', fr: 'Uploader répond à User' }, q => q.msg('Uploader', 'User', 'return')]
      ],
      hint: { en: 'Inside the loop: <code>create Thumbnailer</code>, then a message to it, then <code>destroy Thumbnailer</code> before <code>end</code>.', fr: 'Dans la boucle : <code>create Thumbnailer</code>, puis un message vers lui, puis <code>destroy Thumbnailer</code> avant <code>end</code>.' },
      solution: `actor User
participant Uploader
participant Thumbnailer
User -> Uploader: upload(photos)
loop [for each photo]
create Thumbnailer
Uploader -> Thumbnailer: new()
Uploader -> Thumbnailer: resize(photo)
Thumbnailer --> Uploader: thumb
destroy Thumbnailer
end
Uploader --> User: done`,
      why: { en: 'The diagram draws one iteration; the loop frame says it repeats. Creating and destroying inside the loop tells the reader each photo gets a fresh, short-lived worker.', fr: 'Le diagramme dessine une itération ; le cadre loop dit qu’elle se répète. Créer et détruire dans la boucle montre que chaque photo a son propre ouvrier, éphémère.' }
    },
    {
      lvl: 7, tier: { en: 'EXPERT', fr: 'EXPERT' }, g: 'var(--g-dusk)', title: { en: 'From code to diagram', fr: 'Du code au diagramme' },
      brief: {
        en: `Reverse-engineer this code into a sequence diagram. Participants: <b>Client</b> (actor), <b>Shop</b>, <b>Payments</b>, <b>Mailer</b>, <b>Warehouse</b>.`,
        fr: `Retrouvez le diagramme de séquence à partir de ce code. Participants : <b>Client</b> (acteur), <b>Shop</b>, <b>Payments</b>, <b>Mailer</b>, <b>Warehouse</b>.`
      },
      code: { en: `function placeOrder(cart):          // called by Client
  for attempt in 1..3:
    result = payments.charge(total)   // blocks
    if result.ok: break
  if not result.ok:
    return "payment failed"
  in parallel:
    mailer.sendReceipt(cart)   // fire and forget
    warehouse.ship(cart)       // fire and forget
  return "ok"`, fr: `function placeOrder(cart):          // appelée par Client
  for attempt in 1..3:
    result = payments.charge(total)   // bloquant
    if result.ok: break
  if not result.ok:
    return "payment failed"
  en parallèle :
    mailer.sendReceipt(cart)   // envoyer et oublier
    warehouse.ship(cart)       // envoyer et oublier
  return "ok"` },
      starter: { en: `actor Client
participant Shop
participant Payments
participant Mailer
participant Warehouse
`, fr: `actor Client
participant Shop
participant Payments
participant Mailer
participant Warehouse
` },
      checks: [
        [{ en: 'Retries use a loop', fr: 'Les tentatives utilisent une boucle' }, q => q.frag('loop').length > 0],
        [{ en: 'A break sits inside the loop', fr: 'Un break est dans la boucle' }, q => q.nested('loop', 'break')],
        [{ en: 'Shop charges Payments synchronously in the loop', fr: 'Shop débite Payments en synchrone dans la boucle' }, q => q.msgInside('loop', 'Shop', 'Payments', 'sync')],
        [{ en: 'Failure vs success is an alt', fr: 'Échec ou succès est un alt' }, q => q.frag('alt').length > 0 && q.fragBranches('alt') >= 2],
        [{ en: 'A par holds both notifications', fr: 'Un par contient les deux notifications' }, q => q.frag('par').length > 0 && q.fragBranches('par') >= 2],
        [{ en: 'Mailer and Warehouse get async messages', fr: 'Mailer et Warehouse reçoivent des messages asynchrones' }, q => q.msg('Shop', 'Mailer', 'async') && q.msg('Shop', 'Warehouse', 'async')],
        [{ en: 'Client gets a reply in both outcomes', fr: 'Client reçoit une réponse dans les deux cas' }, q => q.msgInside('alt', 'Shop', 'Client', 'return')]
      ],
      hint: { en: 'Structure: <code>loop</code> containing the charge and a <code>break [result.ok]</code>. Then an <code>alt [not ok] / else [ok]</code>. The else operand holds a <code>par … and … end</code> and the "ok" reply.', fr: 'Structure : une <code>loop</code> contenant le débit et un <code>break [result.ok]</code>. Puis un <code>alt [échec] / else [ok]</code>. L’opérande else contient un <code>par … and … end</code> et la réponse « ok ».' },
      solution: `actor Client
participant Shop
participant Payments
participant Mailer
participant Warehouse
Client -> Shop: placeOrder(cart)
loop [attempt <= 3]
Shop -> Payments: charge(total)
Payments --> Shop: result
break [result.ok]
Shop -> Shop: keep(result)
end
end
alt [not result.ok]
Shop --> Client: "payment failed"
else [else]
par
Shop ->> Mailer: sendReceipt(cart)
and
Shop ->> Warehouse: ship(cart)
end
Shop --> Client: "ok"
end`,
      why: { en: 'break inside loop exits the retries early. The early return becomes an alt, because a sequence diagram has no "return from the middle". The two fire-and-forget calls go in a par with open arrowheads, since their order does not matter and nobody waits.', fr: 'Un break dans la boucle arrête les tentatives plus tôt. Le retour anticipé devient un alt, car un diagramme de séquence n’a pas de « retour au milieu ». Les deux appels « envoyer et oublier » vont dans un par avec des pointes ouvertes : leur ordre importe peu et personne n’attend.' }
    }
  ];
  function exercises() {
    const ladder = $('#ladder');
    const openIdx = $$('.ex.open', ladder).map(e => +e.dataset.i);
    ladder.innerHTML = '';
    const KEYS = 'uml-seq:ex';
    const state = Course.store.get(KEYS, {});
    const save = () => Course.store.set(KEYS, state);
    const checkDone = () => { if (EX.every((e, i) => state[i] && (state[i].solved || state[i].revealed))) Course.markDone('exercises'); };
    EX.forEach((ex, i) => {
      const el = document.createElement('article'); el.className = 'panel ex'; el.dataset.i = i;
      const diff = Array.from({ length: 7 }, (_, k) => `<i class="${k < ex.lvl ? 'on' : ''}"></i>`).join('');
      el.style.setProperty('--g', ex.g);
      const code = ex.code ? `<pre class="ex-code">${esc(T(ex.code))}</pre>` : '';
      el.innerHTML = `
        <button class="ex-head" type="button" aria-expanded="false">
          <span class="ex-lvl">${ex.lvl}<small>${T(ex.tier)}</small></span>
          <span><h4>${T(ex.title)}</h4><span class="meta"><span class="diff" aria-label="${T('Difficulty', 'Difficulté')} ${ex.lvl}/7">${diff}</span><span class="tag status"></span><span class="tag xp-tag">+40 XP</span></span></span>
          <span class="chev">${I.chev}</span>
        </button>
        <div class="ex-body">
          <div class="ex-brief">${T(ex.brief)}${code}</div>
          <div class="ex-work">
            <div class="editor">
              <div class="editor-top"><span class="tag"><i></i>${T('your answer', 'votre réponse')}</span><button class="ctl" type="button" data-x="reset" style="margin-left:auto">${T('Reset', 'Réinitialiser')}</button></div>
              <div class="code-area"><div class="gutter" aria-hidden="true"></div><textarea spellcheck="false" aria-label="${T('Your answer for exercise', 'Votre réponse à l’exercice')} ${ex.lvl}" autocapitalize="off" autocomplete="off"></textarea></div>
              <ul class="errs"></ul>
            </div>
            <div class="lab-out"><div class="sd-stage" style="min-height:220px"></div><ul class="checks"></ul></div>
          </div>
          <div class="hint">${I.bulb} ${T(ex.hint)}</div>
          <div class="ex-actions">
            <button class="btn sm ghost" type="button" data-x="hint">${I.bulb}<span>${T('Show a hint', 'Voir un indice')}</span></button>
            <button class="btn sm" type="button" data-x="sol" style="--g:${ex.g}">${I.eye}<span>${T('Reveal solution', 'Afficher la solution')}</span></button>
            <span class="note">${T('The solution stays hidden until you reveal it.', 'La solution reste cachée jusqu’à ce que vous l’affichiez.')}</span>
          </div>
          <div class="solution">
            <pre></pre>
            <div class="sol-stage"><div class="dia" style="margin:0;border:0;box-shadow:none"></div></div>
            <div class="why-sol"><span class="sol-badge">${I.check} ${T('MODEL ANSWER', 'CORRIGÉ')}</span> ${T(ex.why)}</div>
          </div>
        </div>`;
      ladder.appendChild(el);
      const head = $('.ex-head', el), ta = $('textarea', el), stageEl = $('.lab-out .sd-stage', el), checks = $('.checks', el), status = $('.status', el);
      const st = state[i] || (state[i] = {});
      let ed, solShown = false;
      const evaluate = () => {
        const d = SeqDiag.render(stageEl, ta.value); d.setTime(Infinity);
        ed.showErrors(d.errors);
        const q = SeqDiag.query(d.model);
        let ok = 0;
        checks.innerHTML = ex.checks.map(([lab, fn]) => { let r = false; try { r = !!fn(q); } catch (e) { r = false; } if (r) ok++; return `<li class="${r ? 'ok' : ''}">${T(lab)}</li>`; }).join('');
        const solved = ok === ex.checks.length && !d.errors.length;
        if (ta.value !== T(ex.starter)) st.draft = ta.value;
        if (solved && !st.solved) {
          st.solved = true; const r = head.getBoundingClientRect(); Course.confetti(r.left + 40, r.top + 30);
          Course.award('ex:' + i, st.revealed ? 10 : 40, r.left + 60, r.top);
          Course.toast(T('Exercise ' + ex.lvl + ' solved', 'Exercice ' + ex.lvl + ' résolu'));
        }
        paintStatus(ok);
        save(); checkDone();
      };
      const paintStatus = ok => {
        const s = st.solved ? ['var(--ok)', T('solved', 'résolu')] : st.revealed ? ['var(--c-amber)', T('solution viewed', 'solution consultée')] : ok ? ['var(--c-azure)', ok + ' / ' + ex.checks.length + ' ' + T('checks', 'critères')] : ['var(--line-2)', T('not started', 'pas commencé')];
        status.innerHTML = `<i style="background:${s[0]}"></i>${s[1]}`;
      };
      ed = editor(ta, $('.gutter', el), $('.errs', el), evaluate);
      ta.value = st.draft || T(ex.starter); ed.paint();
      let built = false;
      const open = on => {
        el.classList.toggle('open', on); head.setAttribute('aria-expanded', String(on));
        if (on && !built) { built = true; evaluate(); }
      };
      head.addEventListener('click', () => open(!el.classList.contains('open')));
      if (openIdx.includes(i)) open(true);
      $('[data-x="reset"]', el).addEventListener('click', () => { ta.value = T(ex.starter); delete st.draft; ed.paint(); evaluate(); });
      $('[data-x="hint"]', el).addEventListener('click', e => { const h = $('.hint', el); h.classList.toggle('on'); $('span', e.currentTarget).textContent = h.classList.contains('on') ? T('Hide hint', 'Masquer l’indice') : T('Show a hint', 'Voir un indice'); });
      $('[data-x="sol"]', el).addEventListener('click', e => {
        const s = $('.solution', el); solShown = !s.classList.contains('on');
        s.classList.toggle('on', solShown);
        $('span', e.currentTarget).textContent = solShown ? T('Hide solution', 'Masquer la solution') : T('Reveal solution', 'Afficher la solution');
        if (solShown) {
          $('pre', s).textContent = ex.solution;
          mountPlayer($('.sol-stage .dia', s), ex.solution, { title: 'solution.puml', bare: true });
          st.revealed = true; save(); paintStatus(0); checkDone();
        }
      });
      paintStatus(0);
    });
  }

  /* ------------------------------------------------------------------
     11 · cheat sheet
     ------------------------------------------------------------------ */
  const SHEET = [
    [{ en: 'Lifeline', fr: 'Ligne de vie' }, { en: 'Head plus dashed line. <code>name : Type</code>', fr: 'Tête et ligne pointillée. <code>nom : Type</code>' }, `<rect x="70" y="4" width="60" height="18" rx="4" class="s" stroke="var(--c-azure)"/><path class="s" d="M100 22v30" stroke="var(--c-azure)" stroke-dasharray="4 4"/>`],
    [{ en: 'Actor', fr: 'Acteur' }, { en: 'A human or external system', fr: 'Un humain ou un système externe' }, `<circle cx="100" cy="10" r="6" class="s" stroke="var(--c-coral)"/><path class="s" d="M100 16v16M90 22h20M100 32l-8 12M100 32l8 12" stroke="var(--c-coral)"/>`],
    [{ en: 'Entity', fr: 'Entité' }, { en: 'Stored business object', fr: 'Objet métier stocké' }, `<circle cx="100" cy="20" r="12" class="s" stroke="var(--c-mint)"/><path class="s" d="M86 38h28" stroke="var(--c-mint)"/>`],
    [{ en: 'Database', fr: 'Base de données' }, { en: 'A data store', fr: 'Un stockage de données' }, `<path class="s" d="M86 12v24a14 5 0 0 0 28 0V12" stroke="var(--c-teal)"/><ellipse cx="100" cy="12" rx="14" ry="5" class="s" stroke="var(--c-teal)"/>`],
    [{ en: 'Activation', fr: 'Activation' }, { en: 'Busy handling a call', fr: 'Occupé à traiter un appel' }, `<path class="s" d="M100 2v50" stroke="var(--line-2)" stroke-dasharray="4 4"/><rect x="95" y="10" width="10" height="34" rx="2" fill="var(--act-fill)" stroke="var(--act-stroke)"/>`],
    [{ en: 'Synchronous', fr: 'Synchrone' }, { en: '<code>A -&gt; B</code> sender waits', fr: '<code>A -&gt; B</code> l’émetteur attend' }, `<path class="s" d="M30 27H160" stroke="var(--sync)"/><path d="M170 27l-12-6v12z" fill="var(--sync)"/>`],
    [{ en: 'Asynchronous', fr: 'Asynchrone' }, { en: '<code>A -&gt;&gt; B</code> fire and forget', fr: '<code>A -&gt;&gt; B</code> envoyer et oublier' }, `<path class="s" d="M30 27H168" stroke="var(--async)"/><path class="s" d="M158 20l10 7-10 7" stroke="var(--async)"/>`],
    [{ en: 'Return', fr: 'Retour' }, { en: '<code>B --&gt; A</code> dashed, open head', fr: '<code>B --&gt; A</code> pointillés, pointe ouverte' }, `<path class="s" d="M170 27H32" stroke="var(--ret)" stroke-dasharray="6 4"/><path class="s" d="M42 20l-10 7 10 7" stroke="var(--ret)"/>`],
    [{ en: 'Self message', fr: 'Message réflexif' }, { en: '<code>A -&gt; A</code> nested activation', fr: '<code>A -&gt; A</code> activation imbriquée' }, `<path class="s" d="M80 10H130V40H86" stroke="var(--sync)"/><path d="M80 40l10-5v10z" fill="var(--sync)"/>`],
    [{ en: 'Create', fr: 'Création' }, { en: '<code>create X</code> dashed to the new head', fr: '<code>create X</code> pointillés vers la nouvelle tête' }, `<path class="s" d="M20 27H110" stroke="var(--create)" stroke-dasharray="6 4"/><path class="s" d="M100 20l10 7-10 7" stroke="var(--create)"/><rect x="112" y="16" width="64" height="22" rx="4" class="s" stroke="var(--create)"/>`],
    [{ en: 'Destroy', fr: 'Destruction' }, { en: '<code>destroy X</code> ends the lifeline', fr: '<code>destroy X</code> termine la ligne de vie' }, `<path class="s" d="M100 2v30" stroke="var(--line-2)" stroke-dasharray="4 4"/><path class="s" d="M90 28l20 20M110 28l-20 20" stroke="var(--destroy)" stroke-width="3"/>`],
    [{ en: 'Note', fr: 'Note' }, { en: '<code>note over A: text</code>', fr: '<code>note over A: texte</code>' }, `<path class="s" d="M60 10H132L140 18V44H60Z M132 10V18H140" stroke="var(--c-amber)"/><path class="s" d="M70 24h50M70 32h36" stroke="var(--muted)"/>`],
    [{ en: 'alt / else', fr: 'alt / else' }, { en: 'Exactly one guarded operand runs', fr: 'Un seul opérande gardé s’exécute' }, `<rect x="20" y="4" width="160" height="46" rx="4" class="s" stroke="var(--f-alt)"/><path d="M20 27h160" stroke="var(--f-alt)" stroke-dasharray="5 4"/><path d="M20 9a5 5 0 0 1 5-5h20v10l-6 6H20z" fill="var(--f-alt)"/>`],
    [{ en: 'opt', fr: 'opt' }, { en: 'Runs once, or not at all', fr: 'Une fois, ou pas du tout' }, `<rect x="20" y="4" width="160" height="46" rx="4" class="s" stroke="var(--f-opt)"/><path d="M20 9a5 5 0 0 1 5-5h20v10l-6 6H20z" fill="var(--f-opt)"/><text x="54" y="16" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--f-opt)">[coupon]</text>`],
    [{ en: 'loop', fr: 'loop' }, { en: 'Repeats while the guard holds', fr: 'Se répète tant que la garde est vraie' }, `<rect x="20" y="4" width="160" height="46" rx="4" class="s" stroke="var(--f-loop)"/><path d="M20 9a5 5 0 0 1 5-5h26v10l-6 6H20z" fill="var(--f-loop)"/><text x="58" y="16" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--f-loop)">[for each]</text>`],
    [{ en: 'par / break', fr: 'par / break' }, { en: 'Parallel operands / exit early', fr: 'Opérandes parallèles / sortie anticipée' }, `<rect x="20" y="4" width="160" height="46" rx="4" class="s" stroke="var(--f-par)"/><path d="M20 27h160" stroke="var(--f-par)" stroke-dasharray="5 4"/><path d="M20 9a5 5 0 0 1 5-5h20v10l-6 6H20z" fill="var(--f-par)"/>`]
  ];
  function sheet() {
    const g = $('#sheetGrid'); g.innerHTML = '';
    SHEET.forEach(([t, d, svg]) => {
      const c = document.createElement('div');
      c.innerHTML = `<svg viewBox="0 0 200 54" aria-hidden="true">${svg}</svg><b>${T(t)}</b><small>${T(d)}</small>`;
      g.appendChild(c);
    });
  }

  /* ------------------------------------------------------------------
     Quizzes
     ------------------------------------------------------------------ */
  const arrowSvg = (kind) => {
    const c = { sync: 'var(--sync)', async: 'var(--async)', ret: 'var(--ret)' }[kind];
    if (kind === 'sync') return `<svg viewBox="0 0 160 30" aria-label="solid, filled head"><path d="M10 15H140" stroke="${c}" stroke-width="2.2"/><path d="M150 15l-12-6v12z" fill="${c}"/></svg>`;
    if (kind === 'async') return `<svg viewBox="0 0 160 30" aria-label="solid, open head"><path d="M10 15H148" stroke="${c}" stroke-width="2.2"/><path d="M138 8l11 7-11 7" fill="none" stroke="${c}" stroke-width="2.2"/></svg>`;
    if (kind === 'dsync') return `<svg viewBox="0 0 160 30" aria-label="dashed, filled head"><path d="M10 15H140" stroke="var(--ret)" stroke-width="2.2" stroke-dasharray="6 4"/><path d="M150 15l-12-6v12z" fill="var(--ret)"/></svg>`;
    return `<svg viewBox="0 0 160 30" aria-label="dashed, open head"><path d="M150 15H12" stroke="${c}" stroke-width="2.2" stroke-dasharray="6 4"/><path d="M22 8l-11 7 11 7" fill="none" stroke="${c}" stroke-width="2.2"/></svg>`;
  };
  const fig = src => host => { const s = document.createElement('div'); s.className = 'sd-stage'; host.appendChild(s); SeqDiag.render(s, T(src)).setTime(Infinity); };
  const QUIZ = {
    why: { title: { en: 'Check: what a sequence diagram shows', fr: 'Vérification : ce que montre un diagramme de séquence' }, questions: [
      { q: { en: 'What does the vertical axis of a sequence diagram represent?', fr: 'Que représente l’axe vertical d’un diagramme de séquence ?' }, opts: [{ en: 'The order in which things happen, top to bottom', fr: 'L’ordre des événements, de haut en bas' }, { en: 'Exact elapsed time in milliseconds', fr: 'Le temps écoulé exact en millisecondes' }, { en: 'How important each message is', fr: 'L’importance de chaque message' }, { en: 'The class hierarchy', fr: 'La hiérarchie des classes' }], a: 0, why: { en: 'Time flows downward, but there is no scale. A longer gap between two arrows does not mean more time passed.', fr: 'Le temps descend, mais sans échelle. Un plus grand écart entre deux flèches ne veut pas dire plus de temps.' } },
      { q: { en: 'You need to show how a "Reset password" request travels through UI, API and database. Which diagram fits best?', fr: 'Vous devez montrer comment une demande « Réinitialiser le mot de passe » traverse l’IHM, l’API et la base. Quel diagramme convient le mieux ?' }, opts: [{ en: 'Class diagram', fr: 'Diagramme de classes' }, { en: 'Sequence diagram', fr: 'Diagramme de séquence' }, { en: 'Deployment diagram', fr: 'Diagramme de déploiement' }, { en: 'Use case diagram', fr: 'Diagramme de cas d’utilisation' }], a: 1, why: { en: 'Ordered interactions between participants in one scenario are exactly what sequence diagrams are for.', fr: 'Des interactions ordonnées entre participants dans un scénario : c’est exactement le rôle du diagramme de séquence.' } },
      { q: { en: 'In the anatomy diagram, which part shows that "web" is busy?', fr: 'Dans le diagramme d’anatomie, quel élément montre que « web » est occupé ?' }, opts: [{ en: 'The dashed lifeline', fr: 'La ligne de vie pointillée' }, { en: 'The frame with "opt"', fr: 'Le cadre « opt »' }, { en: 'The thin activation bar', fr: 'La fine barre d’activation' }, { en: 'The head box', fr: 'La boîte de tête' }], a: 2, why: { en: 'The activation bar (execution specification) covers the period when a participant is executing or waiting on a call it made.', fr: 'La barre d’activation (spécification d’exécution) couvre la période où un participant s’exécute ou attend un appel qu’il a fait.' } }
    ] },
    lifelines: { title: { en: 'Check: lifelines', fr: 'Vérification : lignes de vie' }, questions: [
      { q: { en: 'What does the head <code>c : Cart</code> mean?', fr: 'Que signifie la tête <code>c : Panier</code> ?' }, opts: [{ en: 'A class named c that extends Cart', fr: 'Une classe c qui hérite de Panier' }, { en: 'An object named c of type Cart', fr: 'Un objet nommé c, de type Panier' }, { en: 'A message c sent to Cart', fr: 'Un message c envoyé à Panier' }, { en: 'A cart with c items', fr: 'Un panier de c articles' }], a: 1, why: { en: 'Lifeline heads use <code>name : Type</code>. Omit the name (<code>: Cart</code>) when any instance will do.', fr: 'Les têtes s’écrivent <code>nom : Type</code>. Omettez le nom (<code>: Panier</code>) quand n’importe quelle instance convient.' } },
      { q: { en: 'Which symbol is best for the customer who uses your app?', fr: 'Quel symbole convient au client qui utilise votre appli ?' }, opts: [{ en: 'Database', fr: 'Base de données' }, { en: 'Control', fr: 'Contrôle' }, { en: 'Actor', fr: 'Acteur' }, { en: 'Entity', fr: 'Entité' }], a: 2, why: { en: 'People and external systems outside the system being designed are actors, drawn as a stick figure.', fr: 'Les personnes et systèmes externes au système conçu sont des acteurs, dessinés en bonhomme.' } },
      { q: { en: 'An <b>Order</b> object stored in your system is best drawn as…', fr: 'Un objet <b>Commande</b> stocké dans votre système se dessine plutôt comme…' }, opts: [{ en: 'An entity: a circle on a horizontal line', fr: 'Une entité : un cercle posé sur un trait' }, { en: 'An actor', fr: 'Un acteur' }, { en: 'A boundary', fr: 'Une frontière' }, { en: 'A destroy X', fr: 'Un X de destruction' }], a: 0, why: { en: 'Entities are the stored business objects of the system. Their symbol is a circle sitting on a line.', fr: 'Les entités sont les objets métier stockés du système. Leur symbole est un cercle posé sur un trait.' } },
      { q: { en: 'Message A sits 2 cm above message B on the page. What do you know?', fr: 'Le message A est 2 cm au-dessus du message B. Que savez-vous ?' }, opts: [{ en: 'A happened before B', fr: 'A a eu lieu avant B' }, { en: 'A took 2 seconds longer', fr: 'A a pris 2 secondes de plus' }, { en: 'A and B happened at the same time', fr: 'A et B ont eu lieu en même temps' }, { en: 'Nothing at all', fr: 'Rien du tout' }], a: 0, why: { en: 'Higher means earlier. The distance itself carries no meaning.', fr: 'Plus haut signifie plus tôt. La distance elle-même ne veut rien dire.' } }
    ] },
    activation: { title: { en: 'Check: activation bars', fr: 'Vérification : barres d’activation' }, questions: [
      { q: { en: 'Why does the caller\'s activation bar keep going while it waits for a synchronous reply?', fr: 'Pourquoi la barre de l’appelant continue-t-elle pendant qu’il attend une réponse synchrone ?' }, opts: [{ en: 'It is a drawing convention with no meaning', fr: 'C’est une convention sans signification' }, { en: 'The caller is still executing: it is blocked inside the call', fr: 'L’appelant s’exécute toujours : il est bloqué dans l’appel' }, { en: 'The caller has been destroyed', fr: 'L’appelant a été détruit' }, { en: 'The caller is sending more messages', fr: 'L’appelant envoie d’autres messages' }], a: 1, why: { en: 'A synchronous caller is suspended inside its own operation until the reply returns, so it is still active.', fr: 'Un appelant synchrone reste suspendu dans sa propre opération jusqu’à la réponse : il est donc toujours actif.' } },
      { q: { en: 'What does a second, offset bar stacked on the same lifeline show?', fr: 'Que montre une seconde barre décalée, empilée sur la même ligne de vie ?' }, opts: [{ en: 'Two different objects', fr: 'Deux objets différents' }, { en: 'A nested call, often a self message', fr: 'Un appel imbriqué, souvent un message réflexif' }, { en: 'A parallel thread', fr: 'Un fil parallèle' }, { en: 'An error', fr: 'Une erreur' }], a: 1, why: { en: 'Stacked bars are nested executions on the same object, like frames on a call stack.', fr: 'Les barres empilées sont des exécutions imbriquées sur le même objet, comme les cadres d’une pile d’appels.' } },
      { q: { en: 'Which event ends the receiver\'s activation bar?', fr: 'Quel événement termine la barre d’activation du destinataire ?' }, opts: [{ en: 'A new synchronous call to it', fr: 'Un nouvel appel synchrone vers lui' }, { en: 'The return message it sends back', fr: 'Le message de retour qu’il renvoie' }, { en: 'A note on the lifeline', fr: 'Une note sur la ligne de vie' }, { en: 'The next fragment', fr: 'Le fragment suivant' }], a: 1, why: { en: 'Returning hands control back. The work is done, so its execution specification ends.', fr: 'Le retour rend le contrôle. Le travail est fini, donc sa spécification d’exécution se termine.' } }
    ] },
    messages: { title: { en: 'Check: message kinds', fr: 'Vérification : types de messages' }, questions: [
      { q: { en: 'Which arrow is an <b>asynchronous</b> message?', fr: 'Quelle flèche est un message <b>asynchrone</b> ?' }, opts: [{ svg: arrowSvg('sync') }, { svg: arrowSvg('async') }, { svg: arrowSvg('ret') }, { svg: arrowSvg('dsync') }], a: 1, why: { en: 'Solid line with an open arrowhead. The sender carries on immediately.', fr: 'Trait plein avec une pointe ouverte. L’émetteur continue immédiatement.' } },
      { q: { en: 'Which arrow is a <b>return</b>?', fr: 'Quelle flèche est un <b>retour</b> ?' }, opts: [{ svg: arrowSvg('async') }, { svg: arrowSvg('dsync') }, { svg: arrowSvg('ret') }, { svg: arrowSvg('sync') }], a: 2, why: { en: 'Dashed line with an open head. A dashed line with a filled head is not valid UML for a reply.', fr: 'Pointillés avec une pointe ouverte. Des pointillés avec une pointe pleine ne sont pas une réponse UML valide.' } },
      { q: { en: 'A payment page calls <code>charge()</code> and must show the result. Which message?', fr: 'Une page de paiement appelle <code>debiter()</code> et doit afficher le résultat. Quel message ?' }, opts: [{ en: 'Asynchronous, then nothing', fr: 'Asynchrone, puis rien' }, { en: 'Synchronous, followed by a return', fr: 'Synchrone, suivi d’un retour' }, { en: 'A create message', fr: 'Un message de création' }, { en: 'A self message', fr: 'Un message réflexif' }], a: 1, why: { en: 'The page needs the answer before continuing, so it blocks on a synchronous call and receives a return.', fr: 'La page a besoin de la réponse pour continuer : elle bloque sur un appel synchrone et reçoit un retour.' } }
    ] },
    lifecycle: { title: { en: 'Check: create and destroy', fr: 'Vérification : création et destruction' }, questions: [
      { q: { en: 'Look at the diagram. Why is the Report head lower than the others?', fr: 'Regardez le diagramme. Pourquoi la tête Rapport est-elle plus basse que les autres ?' }, fig: fig({ en: `participant ": Scheduler" as S
participant ": Builder" as B
participant ": Report" as R
S -> B: nightly()
create R
B -> R: new(date)
R --> B: report
destroy R
B --> S: done`, fr: `participant ": Planificateur" as S
participant ": Générateur" as B
participant ": Rapport" as R
S -> B: chaqueNuit()
create R
B -> R: new(date)
R --> B: rapport
destroy R
B --> S: fini` }), opts: [{ en: 'It is less important', fr: 'Elle est moins importante' }, { en: 'It is created part-way through the scenario', fr: 'Elle est créée en cours de scénario' }, { en: 'It is an actor', fr: 'C’est un acteur' }, { en: 'The diagram is wrong', fr: 'Le diagramme est faux' }], a: 1, why: { en: 'A created object\'s head is drawn at the moment of its create message, not at the top.', fr: 'La tête d’un objet créé est dessinée au moment de son message de création, pas en haut.' } },
      { q: { en: 'What does a large X at the end of a lifeline mean?', fr: 'Que signifie un grand X au bout d’une ligne de vie ?' }, opts: [{ en: 'The message failed', fr: 'Le message a échoué' }, { en: 'The object is destroyed and can receive nothing more', fr: 'L’objet est détruit et ne peut plus rien recevoir' }, { en: 'The scenario is cancelled', fr: 'Le scénario est annulé' }, { en: 'An exception is thrown', fr: 'Une exception est levée' }], a: 1, why: { en: 'It is a destruction occurrence. The lifeline stops there.', fr: 'C’est une occurrence de destruction. La ligne de vie s’arrête là.' } },
      { q: { en: 'How is a create message drawn?', fr: 'Comment dessine-t-on un message de création ?' }, opts: [{ en: 'Solid line, filled head, to the lifeline', fr: 'Trait plein, pointe pleine, vers la ligne de vie' }, { en: 'Dashed line, open head, to the new head box', fr: 'Pointillés, pointe ouverte, vers la nouvelle tête' }, { en: 'Dotted line with an X', fr: 'Ligne pointillée avec un X' }, { en: 'No arrow, the box just appears', fr: 'Pas de flèche, la boîte apparaît' }], a: 1, why: { en: 'UML draws creation as a dashed arrow with an open head that points at the new object\'s head.', fr: 'UML dessine la création comme une flèche en pointillés à pointe ouverte qui vise la tête du nouvel objet.' } }
    ] },
    fragments: { title: { en: 'Check: combined fragments', fr: 'Vérification : fragments combinés' }, questions: [
      { q: { en: 'Checkout must either charge a card <em>or</em> redeem a gift card, never both. Which operator?', fr: 'Le paiement doit soit débiter une carte, <em>soit</em> utiliser une carte cadeau, jamais les deux. Quel opérateur ?' }, opts: ['opt', 'alt', 'par', 'loop'], a: 1, why: { en: 'Mutually exclusive choices with guards are alt. opt has only one operand.', fr: 'Des choix mutuellement exclusifs avec gardes, c’est alt. opt n’a qu’un opérande.' } },
      { q: { en: 'Look at the diagram. In which order can <code>email()</code> and <code>ship()</code> happen?', fr: 'Regardez le diagramme. Dans quel ordre <code>email()</code> et <code>ship()</code> peuvent-ils se produire ?' }, fig: fig(`participant ": Orders" as O
participant ": Mailer" as M
participant ": Warehouse" as W
par
O ->> M: email()
and
O ->> W: ship()
end`), opts: [{ en: 'email() always first', fr: 'email() toujours en premier' }, { en: 'ship() always first', fr: 'ship() toujours en premier' }, { en: 'Either order, or overlapping', fr: 'N’importe quel ordre, ou en même temps' }, { en: 'They never both happen', fr: 'Ils n’ont jamais lieu tous les deux' }], a: 2, why: { en: 'par operands run concurrently. Only the order within each operand is fixed.', fr: 'Les opérandes d’un par s’exécutent en concurrence. Seul l’ordre à l’intérieur de chacun est fixé.' } },
      { q: { en: 'What does the text in square brackets, like <code>[stock &gt; 0]</code>, do?', fr: 'À quoi sert le texte entre crochets, comme <code>[stock &gt; 0]</code> ?' }, opts: [{ en: 'Labels the message return value', fr: 'Il étiquette la valeur de retour' }, { en: 'It is a guard: the operand runs only if it is true', fr: 'C’est une garde : l’opérande ne s’exécute que si elle est vraie' }, { en: 'Names the fragment', fr: 'Il nomme le fragment' }, { en: 'Sets a loop counter', fr: 'Il fixe un compteur de boucle' }], a: 1, why: { en: 'A guard is a Boolean condition. An operand is eligible to run only when its guard evaluates to true.', fr: 'Une garde est une condition booléenne. Un opérande ne peut s’exécuter que si sa garde est vraie.' } }
    ] }
  };
  const quizzes = () => $$('.quiz[data-quiz]').forEach(q => Course.quiz(q, QUIZ[q.dataset.quiz]));

  /* ------------------------------------------------------------------
     Boot + language switch
     ------------------------------------------------------------------ */
  const PLAYERS = [['activation', 'activation'], ['messages', 'messages'], ['lifecycle', 'lifecycle']];
  function players() {
    PLAYERS.forEach(([host, src]) => {
      const h = $(`[data-player="${host}"]`);
      mountPlayer(h, SRC(src), { xp: 'play:' + host });
      if (host === 'messages') { msgPlayerHost = h; $$('#arrowCards .arrow-card').forEach(c => c.setAttribute('aria-pressed', 'false')); }
    });
  }
  const go = () => {
    hero(); rotator(); spine(); flips();
    anatomy(); scrub(); players(); arrowCards();
    fragLab(); lab(); example(); mistakes(); exercises(); sheet(); quizzes();
    Course.onLang(() => {
      document.title = T('UML Sequence Diagrams', 'Diagrammes de séquence UML');
      anatomy(); scrub(); players(); fragLab(); labApi.relang(); example(); mistakes(); exercises(); sheet(); quizzes();
      Course.toast(T('Language: English', 'Langue : français'));
    });
    if (Course.lang === 'fr') document.title = 'Diagrammes de séquence UML';
  };
  // wait for web fonts so text measurement in diagrams is exact
  if (document.fonts && document.fonts.ready) {
    let started = false;
    const start = () => { if (!started) { started = true; go(); } };
    document.fonts.ready.then(start); setTimeout(start, 1500);
  } else go();
})();
