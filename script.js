(function() {
	// src/scripts/util.ts
	const all = (s, root = document) => [...root.querySelectorAll(s)];
	const one = (s, root = document) => root.querySelector(s);
	const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
	const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
	const phoneOk = (v) => v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15;
	/** Choices carried in the address, such as /book/?session=discovery. The packed preview sets its own. */
	const query = () => new URLSearchParams(window.previewQuery ?? location.search);
	/** Shows messages beside their fields, links them for screen readers and moves focus to the first one. */
	function showErrors(form, errors) {
		all("[data-error]", form).forEach((p) => {
			const key = p.dataset.error;
			const fields = all(`[name="${key}"]`, form);
			p.textContent = errors[key] ?? "";
			fields.forEach((field) => {
				const hint = field.id ? form.querySelector(`#${CSS.escape(field.id)}-hint`) : null;
				if (errors[key]) {
					field.setAttribute("aria-invalid", "true");
					field.setAttribute("aria-describedby", [p.id, hint?.id].filter(Boolean).join(" "));
				} else {
					field.removeAttribute("aria-invalid");
					if (hint) field.setAttribute("aria-describedby", hint.id);
					else field.removeAttribute("aria-describedby");
				}
			});
		});
		const first = Object.keys(errors)[0];
		if (first) form.querySelector(`[name="${first}"]`)?.focus();
		return !first;
	}
	// src/scripts/shell.ts
	/** Header (phone menu and sticky state) and footer year. Runs once per page load. */
	function initShell() {
		const head = one("[data-head]");
		const menuBtn = one("[data-menu]");
		const wide = matchMedia("(min-width: 1041px)");
		const setMenu = (open) => {
			menuBtn.setAttribute("aria-expanded", String(open));
			one("[data-menu-label]", menuBtn).textContent = open ? "Close menu" : "Menu";
			if (open) head.style.setProperty("--menu-top", `${Math.round(head.getBoundingClientRect().bottom)}px`);
			head.classList.toggle("open", open);
			document.documentElement.classList.toggle("menu-open", open);
		};
		menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
		head.addEventListener("click", (e) => {
			if (e.target.closest("a")) setMenu(false);
		});
		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape" && head.classList.contains("open")) {
				setMenu(false);
				menuBtn.focus();
			}
		});
		wide.addEventListener("change", () => setMenu(false));
		const stick = () => head.classList.toggle("stuck", scrollY > 24);
		addEventListener("scroll", stick, { passive: true });
		stick();
		all("[data-year]").forEach((y) => y.textContent = String((/* @__PURE__ */ new Date()).getFullYear()));
	}
	// src/scripts/motion.ts
	/**
	* Scroll reveals. Only what is still below the screen waits; anything already in view shows at once,
	* and nothing waits for visitors who prefer reduced motion (or whose browser lacks IntersectionObserver).
	*/
	function initMotion(root = document) {
		if (calm() || !("IntersectionObserver" in window)) return;
		const io = new IntersectionObserver((entries) => entries.forEach((e) => {
			if (!e.isIntersecting) return;
			const el = e.target;
			el.classList.remove("wait");
			el.classList.add("in");
			io.unobserve(el);
		}), { rootMargin: "0px 0px -10% 0px" });
		all("[data-reveal], [data-unveil], [data-stagger] > *", root).forEach((el) => {
			if (el.parentElement?.hasAttribute("data-stagger")) el.style.setProperty("--d", `${[...el.parentElement.children].indexOf(el) % 4 * 80}ms`);
			if (el.getBoundingClientRect().top > innerHeight * .95) {
				el.classList.add("wait");
				io.observe(el);
			} else el.classList.add("in");
		});
	}
	/** A gentle parallax on marked photos. Never with reduced motion. */
	let drifting = [];
	let listening = false;
	function initDrift(root = document) {
		if (calm()) return;
		drifting = all("[data-drift]", root);
		let frame = 0;
		const tick = () => {
			frame = 0;
			drifting.forEach((el) => {
				const r = el.getBoundingClientRect();
				if (r.bottom < -200 || r.top > innerHeight + 200) return;
				const t = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
				el.style.setProperty("--drift", `${(t * -(Number(el.dataset.drift) || 30)).toFixed(1)}px`);
			});
		};
		if (!listening) addEventListener("scroll", () => {
			if (!frame) frame = requestAnimationFrame(tick);
		}, { passive: true });
		listening = true;
		tick();
	}
	// src/scripts/forms.ts
	const rules = {
		name: (v) => v.length < 2 ? "Enter your name. A made-up name is fine for this demo." : void 0,
		email: (v) => !emailOk(v) ? "Enter an email address in the form name@example.com." : void 0,
		phone: (v) => v && !phoneOk(v) ? "Enter a phone number of 10 to 15 digits, or leave it blank." : void 0,
		topic: (v) => !v ? "Choose what your message is about." : void 0,
		format: (v) => !v ? "Choose a format." : void 0,
		message: (v) => v.length < 10 ? "Write a short message, at least 10 characters." : void 0,
		consent: (v) => !v ? "Please tick to confirm you understand this is a demo." : void 0
	};
	const val = (f, n) => {
		const els = [...f.querySelectorAll(`[name="${n}"]`)];
		if (els[0]?.type === "checkbox" || els[0]?.type === "radio") return els.filter((e) => e.checked).map((e) => e.value).join(", ");
		return (els[0]?.value ?? "").trim();
	};
	function initForms(root) {
		all("form[data-form]", root).forEach((f) => {
			if (f.dataset.bound) return;
			f.dataset.bound = "1";
			const check = () => {
				const errs = {};
				all("[data-error]", f).forEach((p) => {
					const n = p.dataset.error;
					const field = f.querySelector(`[name="${n}"]`);
					if (!field) return;
					const v = val(f, n);
					if (!v && !field.required) return;
					const msg = (rules[n] ?? ((x) => !x ? "This field is required." : void 0))(v);
					if (msg) errs[n] = msg;
				});
				return errs;
			};
			f.addEventListener("input", (e) => {
				const n = e.target.name;
				if (!n || !f.querySelector(`[name="${n}"][aria-invalid="true"]`)) return;
				if (!check()[n]) {
					one(`[data-error="${n}"]`, f).textContent = "";
					all(`[name="${n}"]`, f).forEach((x) => x.removeAttribute("aria-invalid"));
				}
			});
			f.addEventListener("submit", (e) => {
				e.preventDefault();
				if (!showErrors(f, check())) return;
				const first = val(f, "name").split(" ")[0];
				const ok = document.getElementById(f.dataset.confirm);
				all("[data-fill=\"name\"]", ok).forEach((el) => el.textContent = first);
				f.reset();
				f.hidden = true;
				ok.hidden = false;
				const h = one("h2, h3", ok);
				h.setAttribute("tabindex", "-1");
				h.focus();
				ok.querySelector("[data-again]")?.addEventListener("click", () => {
					ok.hidden = true;
					f.hidden = false;
					f.querySelector("input, select, textarea")?.focus();
				}, { once: true });
			});
		});
	}
	// src/scripts/booking.ts
	/**
	* Demo booking flow: session → format, date and time → details → review → confirmation.
	* DEMO ONLY. Availability is made up in the browser, and nothing the visitor enters is sent, saved or kept:
	* the details live only in this page's form and are cleared when the booking is "confirmed" or the page closes.
	*/
	const SLOTS = [
		"09:00",
		"10:30",
		"12:00",
		"14:00",
		"15:30"
	];
	const HALF_DAY = ["09:00", "13:00"];
	const fmtDay = new Intl.DateTimeFormat("en-GB", {
		weekday: "short",
		day: "numeric",
		month: "short"
	});
	const fmtLong = new Intl.DateTimeFormat("en-GB", {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric"
	});
	const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
	const taken = (day, slot) => [...day + slot].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % 3 === 0;
	const end = (start, mins) => {
		const [h, m] = start.split(":").map(Number);
		const t = h * 60 + m + mins;
		return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
	};
	function initBooking(root) {
		if (root.dataset.bound) return;
		root.dataset.bound = "1";
		const form = one("[data-book-form]", root);
		const steps = all("[data-step]", form);
		const marks = all("[data-mark]", root);
		const done = one("[data-done]", root);
		const grid = one(".book-grid", root);
		const daysBox = one("[data-days]", form);
		const slotsBox = one("[data-slots]", form);
		const slotNote = one("[data-slot-note]", form);
		let at = 0;
		const v = (n) => {
			const els = all(`[name="${n}"]`, form);
			if (els[0]?.type === "radio" || els[0]?.type === "checkbox") return els.find((e) => e.checked)?.value ?? "";
			return (els[0]?.value ?? "").trim();
		};
		const session = () => form.querySelector("[name=\"session\"]:checked");
		const label = (n) => form.querySelector(`[name="${n}"]:checked`)?.dataset.label ?? "";
		const days = [];
		const d = /* @__PURE__ */ new Date();
		while (days.length < 15) {
			d.setDate(d.getDate() + 1);
			if (d.getDay() % 6) days.push(new Date(d));
		}
		daysBox.replaceChildren(...days.map((day, i) => {
			const l = document.createElement("label");
			l.className = "day";
			const free = SLOTS.filter((s) => !taken(iso(day), s)).length;
			const [wk, ...rest] = fmtDay.format(day).split(" ");
			l.innerHTML = `<input type="radio" name="day" value="${iso(day)}" data-label="${fmtLong.format(day)}" ${i === 0 ? "aria-describedby=\"day-err\"" : ""}><span class="day-wk">${wk.replace(",", "")}</span><span class="day-n">${rest.join(" ")}</span><span class="day-free">${free} open</span>`;
			return l;
		}));
		const drawSlots = () => {
			const day = v("day");
			const s = session();
			if (!day || !s) {
				slotsBox.replaceChildren();
				slotNote.textContent = day ? "" : "Choose a day to see open times.";
				return;
			}
			const list = Number(s.dataset.mins) >= 240 ? HALF_DAY : SLOTS;
			const prev = v("time");
			slotsBox.replaceChildren(...list.map((t) => {
				const busy = taken(day, t);
				const l = document.createElement("label");
				l.className = "slot";
				l.innerHTML = `<input type="radio" name="time" value="${t}" data-label="${t} to ${end(t, Number(s.dataset.mins))} WAT" ${busy ? "disabled" : ""} ${t === prev && !busy ? "checked" : ""}><span>${t}</span><small>${busy ? "Taken" : "Open"}</small>`;
				return l;
			}));
			slotNote.textContent = `Times for ${fmtLong.format(/* @__PURE__ */ new Date(day + "T12:00"))}, West Africa Time. Sample availability only.`;
		};
		const paint = () => {
			const s = session();
			const set = (k, text) => all(`[data-sum="${k}"]`, root).forEach((el) => el.textContent = text || el.dataset.empty || "—");
			set("session", s ? `${s.dataset.label} · ${s.dataset.length}` : "");
			set("price", s?.dataset.price ?? "");
			set("format", label("format"));
			set("day", label("day"));
			set("time", label("time"));
			set("name", v("name"));
			set("email", v("email"));
			set("phone", v("phone"));
			set("focus", v("focus"));
		};
		const go = (n, focus = true) => {
			at = n;
			steps.forEach((s, i) => s.hidden = i !== n);
			marks.forEach((m, i) => {
				m.classList.toggle("done", i < n);
				if (i === n) m.setAttribute("aria-current", "step");
				else m.removeAttribute("aria-current");
			});
			paint();
			if (!focus) return;
			const h = one("legend, h2", steps[n]);
			h.setAttribute("tabindex", "-1");
			h.focus({ preventScroll: true });
			const top = root.getBoundingClientRect().top + scrollY - 110;
			if (scrollY > top) scrollTo({
				top,
				behavior: calm() ? "instant" : "smooth"
			});
		};
		const checks = {
			0: () => session() ? {} : { session: "Choose a session type to continue." },
			1: () => {
				const e = {};
				if (!v("format")) e.format = "Choose how you would like to meet.";
				if (!v("day")) e.day = "Choose a day.";
				else if (!v("time")) e.time = "Choose an open time.";
				return e;
			},
			2: () => {
				const e = {};
				if (v("name").length < 2) e.name = "Enter your name. A made-up name is fine for this demo.";
				if (!emailOk(v("email"))) e.email = "Enter an email address in the form name@example.com.";
				if (v("phone") && !phoneOk(v("phone"))) e.phone = "Enter a phone number of 10 to 15 digits, or leave it blank.";
				if (!v("consent")) e.consent = "Please tick to confirm you understand this is a demo.";
				return e;
			}
		};
		const clear = (n) => {
			const err = form.querySelector(`[data-error="${n}"]`);
			if (err) {
				err.textContent = "";
				all(`[name="${n}"]`, form).forEach((x) => x.removeAttribute("aria-invalid"));
			}
		};
		form.addEventListener("change", (e) => {
			const t = e.target;
			if (t.name === "day" || t.name === "session") drawSlots();
			if (t.type === "radio" || t.type === "checkbox") clear(t.name);
			paint();
		});
		form.addEventListener("input", (e) => {
			const t = e.target;
			if (t.getAttribute("aria-invalid") === "true" && !checks[2]()[t.name]) clear(t.name);
			paint();
		});
		all("[data-back]", form).forEach((b) => b.addEventListener("click", () => go(at - 1)));
		all("[data-edit]", form).forEach((b) => b.addEventListener("click", () => go(Number(b.dataset.edit))));
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const errs = checks[at]?.() ?? {};
			if (!showErrors(steps[at], errs)) return;
			if (at < steps.length - 1) return go(at + 1);
			paint();
			one("[data-ref]", done).textContent = `DEMO-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
			all("[data-fill=\"first\"]", done).forEach((el) => el.textContent = v("name").split(" ")[0]);
			form.reset();
			grid.hidden = true;
			one("[data-steps]", root).hidden = true;
			done.hidden = false;
			const h = one("h2", done);
			h.setAttribute("tabindex", "-1");
			h.focus({ preventScroll: true });
			scrollTo({
				top: root.getBoundingClientRect().top + scrollY - 110,
				behavior: calm() ? "instant" : "smooth"
			});
		});
		one("[data-restart]", done).addEventListener("click", () => {
			done.hidden = true;
			grid.hidden = false;
			one("[data-steps]", root).hidden = false;
			drawSlots();
			go(0);
		});
		const pick = query().get("session");
		const pre = pick && form.querySelector(`[name="session"][value="${CSS.escape(pick)}"]`);
		if (pre) pre.checked = true;
		root.classList.add("ready");
		drawSlots();
		go(0, false);
	}
	// src/scripts/page.ts
	/** Everything inside <main>. Runs on each page load (and on each page swap in the packed preview). */
	function initPage() {
		const main = document.getElementById("main");
		initMotion(main);
		initDrift(main);
		initForms(main);
		const book = main.querySelector("[data-booking]");
		if (book) initBooking(book);
		all("select[data-prefill]", main).forEach((el) => {
			const v = query().get(el.dataset.prefill);
			const o = v && [...el.options].find((o) => o.value.toLowerCase() === v.toLowerCase());
			if (o) el.value = o.value;
		});
		all("[data-filter]", main).forEach((bar) => {
			const items = all("[data-cat]", main);
			const status = bar.querySelector("[data-filter-status]");
			all("button", bar).forEach((b) => b.addEventListener("click", () => {
				all("button", bar).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
				const c = b.dataset.value;
				let n = 0;
				items.forEach((it) => {
					const show = c === "all" || it.dataset.cat === c;
					it.hidden = !show;
					if (show) n++;
				});
				if (status) status.textContent = `Showing ${n} ${n === 1 ? "article" : "articles"}${c === "all" ? "" : ` in ${c}`}.`;
			}));
		});
	}
	// src/data/services.ts
	const services = [
		{
			id: "strategy",
			n: "01",
			title: "Business strategy",
			short: "A clear, one-page plan for where the business is going and what to stop doing.",
			lead: "For owner-led businesses that have grown by instinct and now need a plan the whole team can see. Together we test what is working, name the few priorities that matter, and turn them into a rhythm of decisions you can keep.",
			who: "Owner-managed businesses of 5 to 80 people, in services, retail, food, logistics and tech.",
			includes: [
				"Two-hour diagnostic with the founder and key staff",
				"Customer and numbers review, in plain language",
				"A one-page strategy with three to five priorities",
				"Quarterly review template and a first review together",
				"Four follow-up calls over the next quarter"
			],
			format: "In person in Lagos or online",
			length: "6-week sprint",
			price: "₦850,000 (sample price)",
			photo: "duo-charts",
			alt: "Two colleagues reviewing charts together on a laptop",
			book: "strategy-session"
		},
		{
			id: "leadership",
			n: "02",
			title: "Leadership coaching",
			short: "One-to-one coaching for new and growing leaders who want to lead with steadiness.",
			lead: "For people stepping into bigger roles: a first management job, a promotion over former peers, or a seat at the leadership table. Sessions are practical and confidential, built around the real situations in your week.",
			who: "Team leads, managers and directors in companies, NGOs and the public sector.",
			includes: [
				"A short 360 conversation with people you choose",
				"Fortnightly 60-minute sessions",
				"A personal leadership plan, reviewed monthly",
				"Messages between sessions for urgent moments",
				"A closing review and next-steps plan"
			],
			format: "Online, with optional in-person sessions in Lagos",
			length: "3 or 6 months",
			price: "From ₦450,000 for 3 months (sample price)",
			photo: "coach-window",
			alt: "A coach standing by a bright office window",
			book: "leadership-intro"
		},
		{
			id: "founders",
			n: "03",
			title: "Founder support",
			short: "A steady thinking partner for founders carrying every decision alone.",
			lead: "A monthly retainer for founders in their first five years. We meet regularly to think through hiring, pricing, investors, co-founder tension and the quiet question of whether you are building the business you actually want.",
			who: "Founders and co-founders of early-stage and growing businesses.",
			includes: [
				"Two 75-minute sessions a month",
				"Same-week calls for big decisions",
				"Board and investor update review",
				"Hiring and role-design support",
				"A quarterly \"founder health\" check-in"
			],
			format: "Online or in person in Lagos",
			length: "Monthly, three-month minimum",
			price: "₦300,000 a month (sample price)",
			photo: "founder-laptop",
			alt: "A young founder working on a laptop at a desk",
			book: "founder-intensive"
		},
		{
			id: "workshops",
			n: "04",
			title: "Workshops & speaking",
			short: "Practical sessions for teams, conferences and leadership offsites.",
			lead: "Interactive workshops and talks on strategy, leadership and working well together. Every session is shaped with you beforehand, so people leave with tools they use on Monday, not just notes.",
			who: "Companies, associations, NGOs, accelerators and conference organisers.",
			includes: [
				"A planning call to shape the session",
				"Half-day, full-day or keynote formats",
				"Worksheets and a short follow-up guide",
				"Optional follow-up session for leaders",
				"Works for 10 to 300 people"
			],
			format: "In person across Nigeria, or online",
			length: "45 minutes to 2 days",
			price: "From ₦1,200,000 per workshop (sample price)",
			photo: "team-table",
			alt: "A team gathered around a white table during a workshop",
			book: "workshop-call"
		}
	];
	/** Session types for the demo booking flow. */
	const sessions = [
		{
			id: "discovery",
			title: "Discovery call",
			length: "30 min",
			mins: 30,
			price: "Free",
			note: "A first conversation to see if we are a good fit."
		},
		{
			id: "strategy-session",
			title: "Strategy session",
			length: "90 min",
			mins: 90,
			price: "₦120,000 (sample)",
			note: "One focused session on a single business decision."
		},
		{
			id: "leadership-intro",
			title: "Leadership coaching intro",
			length: "60 min",
			mins: 60,
			price: "₦75,000 (sample)",
			note: "A first coaching session, credited if you continue."
		},
		{
			id: "founder-intensive",
			title: "Founder intensive",
			length: "Half day",
			mins: 240,
			price: "₦350,000 (sample)",
			note: "Four hours to untangle the big questions."
		},
		{
			id: "workshop-call",
			title: "Workshop planning call",
			length: "45 min",
			mins: 45,
			price: "Free",
			note: "For teams and organisers planning a session."
		}
	];
	// src/data/speaking.ts
	/** Talks, formats and sample events. All fictional placeholder content for the demo. */
	const talks = [
		{
			n: "01",
			title: "Strategy on one page",
			text: "Why most plans fail in the drawer, and how to build one your whole team can actually use.",
			tags: ["Keynote", "Workshop"]
		},
		{
			n: "02",
			title: "Leading the people you grew up with",
			text: "A warm, practical talk for new managers leading former peers, friends and family.",
			tags: ["Keynote", "Panel"]
		},
		{
			n: "03",
			title: "The tired founder",
			text: "Founder fatigue is often a design problem. Simple ways to share the load without losing the vision.",
			tags: ["Keynote", "Fireside"]
		},
		{
			n: "04",
			title: "Meetings that move things",
			text: "A hands-on session that turns weekly meetings into decisions, owners and follow-through.",
			tags: ["Workshop"]
		}
	];
	/** Sample events. None of these are real. */
	const events = [
		{
			day: "18",
			month: "Feb",
			year: "2027",
			title: "Founders Breakfast: The tired founder",
			place: "[Venue placeholder], Victoria Island, Lagos",
			type: "Talk"
		},
		{
			day: "11",
			month: "Mar",
			year: "2027",
			title: "Strategy on one page: half-day workshop",
			place: "Online",
			type: "Workshop"
		},
		{
			day: "22",
			month: "Apr",
			year: "2027",
			title: "Women in Leadership Forum panel",
			place: "[Venue placeholder], Abuja",
			type: "Panel"
		},
		{
			day: "27",
			month: "May",
			year: "2027",
			title: "New managers bootcamp",
			place: "[Venue placeholder], Ikeja, Lagos",
			type: "Workshop"
		}
	];
	// src/data/stories.ts
	const stories = [
		{
			id: "tolu",
			name: "Tolu A.",
			role: "Founder, logistics start-up",
			service: "Founder support",
			quote: "I stopped making every decision at 11pm on my own.",
			challenge: "Three years in, a growing team and a founder who was still the bottleneck for every approval.",
			work: "Monthly founder sessions, a simple decision map, and a new weekly meeting rhythm with two team leads.",
			outcome: "Illustrative outcome: approvals moved to the team leads, and the founder took a first real holiday in three years.",
			photo: "client-glasses",
			alt: "Portrait of a young man in a dark shirt and glasses"
		},
		{
			id: "ngozi",
			name: "Ngozi E.",
			role: "New operations director",
			service: "Leadership coaching",
			quote: "Leading people who used to be my peers felt impossible. Now it feels normal.",
			challenge: "Promoted over former teammates and unsure how to set expectations without losing friendships.",
			work: "Six months of fortnightly coaching, a short 360 conversation and practice for difficult conversations.",
			outcome: "Illustrative outcome: clearer one-to-ones, a team charter written together, and calmer weekly meetings.",
			photo: "client-red",
			alt: "Portrait of a smiling woman with glasses and locs",
			pos: "50% 30%"
		},
		{
			id: "emeka",
			name: "Emeka O.",
			role: "Owner, family food business",
			service: "Business strategy",
			quote: "We finally have a plan that fits on one page, and the whole family agrees with it.",
			challenge: "Second-generation owners pulling in different directions on new branches, pricing and roles.",
			work: "A six-week strategy sprint with a diagnostic workshop, a numbers review and a one-page plan.",
			outcome: "Illustrative outcome: three agreed priorities, one branch plan paused, and a quarterly family review.",
			photo: "client-suit",
			alt: "A man in a dark suit with arms folded",
			pos: "50% 22%"
		},
		{
			id: "funmi",
			name: "Funmi B.",
			role: "Programme lead, education NGO",
			service: "Workshops",
			quote: "Our team left the offsite with decisions, not just sticky notes.",
			challenge: "A dispersed team across three states with overlapping projects and stretched leaders.",
			work: "A two-day leadership offsite, a prioritisation workshop and a follow-up session a month later.",
			outcome: "Illustrative outcome: a shared project calendar, fewer overlapping programmes and clear owners.",
			photo: "client-arms",
			alt: "A woman with braids smiling with arms folded in an office",
			pos: "60% 40%"
		},
		{
			id: "kunle",
			name: "Kunle S.",
			role: "Co-founder, fintech",
			service: "Founder support",
			quote: "Having someone outside the business to think with changed how I lead.",
			challenge: "Co-founder tension over roles after a fundraising round and a fast-growing team.",
			work: "Joint and individual sessions, a role agreement and an investor update template.",
			outcome: "Illustrative outcome: written roles both co-founders signed, and steadier board updates.",
			photo: "client-tablet",
			alt: "A man in a red shirt holding a tablet",
			pos: "50% 30%"
		},
		{
			id: "adaeze",
			name: "Adaeze N.",
			role: "Head of sales, retail group",
			service: "Leadership coaching",
			quote: "I learned to say no to good ideas so we could do great ones.",
			challenge: "A high performer promoted into a leadership role, saying yes to everything and burning out.",
			work: "Three months of coaching on priorities, delegation and setting boundaries with senior colleagues.",
			outcome: "Illustrative outcome: a weekly priorities ritual, two responsibilities handed over, and better sleep.",
			photo: "client-orange",
			alt: "A woman in an orange blazer standing with arms folded",
			pos: "50% 25%"
		}
	];
	// src/data/journal.ts
	const articles = [
		{
			slug: "strategy-on-one-page",
			title: "Your strategy should fit on one page",
			category: "Strategy",
			dek: "If your team cannot remember the plan, they cannot follow it. A short case for shorter plans.",
			date: "2 December 2026",
			iso: "2026-12-02",
			read: "5 min read",
			photo: "duo-desk",
			alt: "Two colleagues working through a plan at a desk",
			pull: "A plan nobody can remember is a plan nobody is following.",
			body: [
				{ p: ["Most business owners I meet have a strategy. It usually lives in one of three places: a long document written for a bank, a slide deck from a retreat two years ago, or their own head. None of those places are where the team can see it.", "A strategy only works when the people doing the work can use it to make choices on a normal Tuesday. That is why I push clients to fit theirs on a single page."] },
				{
					h: "What goes on the page",
					p: ["Where you are going in the next three years, in one sentence. Who you serve best, and who you do not. Three to five priorities for this year, each with an owner. And, most important, a short list of things you will stop doing.", "That last list is where strategy gets real. Every yes needs room, and room comes from no."]
				},
				{
					h: "Review it like a habit",
					p: ["A one-page plan is easy to review, so review it often. Once a quarter, sit with your leaders and ask three questions: what moved, what stalled, and what have we learned that changes the page?", "This is placeholder writing for a demo website. The coach, the advice and the examples are fictional."]
				}
			]
		},
		{
			slug: "leading-former-peers",
			title: "Leading the team you used to be part of",
			category: "Leadership",
			dek: "Promotion over your friends is one of the hardest moves in a career. Four ways to make it easier.",
			date: "18 November 2026",
			iso: "2026-11-18",
			read: "6 min read",
			photo: "duo-talk",
			alt: "Two women talking and laughing in an office",
			pull: "You do not have to stop being kind. You do have to start being clear.",
			body: [
				{ p: ["You were one of the team on Friday. On Monday you are the manager. The jokes are the same, but something has shifted, and everyone feels it.", "This moment is common and rarely talked about. Here is what I share with new leaders in this position."] },
				{
					h: "Name the change out loud",
					p: ["Say it in your first team meeting: things are different now, and you want to get this right together. People relax when the awkward thing has been said."]
				},
				{
					h: "Hold one-to-ones early",
					p: ["Meet each person on their own in your first two weeks. Ask what they need from you, what they hope will not change, and what they wish the old manager had done."]
				},
				{
					h: "Be clear before you are close",
					p: ["Friendship can stay, but expectations must be written down. Agree goals and ways of working in the open, so no one wonders whether favourites are being played.", "This is a placeholder article for a demo website. The coach and examples are fictional."]
				}
			]
		},
		{
			slug: "founder-fatigue",
			title: "Founder fatigue is a design problem",
			category: "Founders",
			dek: "When every decision runs through you, the business is designed to exhaust you. It can be redesigned.",
			date: "4 November 2026",
			iso: "2026-11-04",
			read: "4 min read",
			photo: "founder-laptop",
			alt: "A founder working late on a laptop",
			pull: "Tiredness is information. It tells you where the business is leaning on you.",
			body: [
				{ p: ["Founders often describe their tiredness as a personal failing. Not enough discipline, not enough sleep, not enough hours. But when I map where their week goes, the pattern is usually structural.", "Every approval, every difficult customer and every hiring decision flows to one desk. That is a design, and designs can change."] },
				{
					h: "Map the decisions",
					p: ["For one week, write down every decision you make and who could make it instead. Most founders find that a third could move to someone else with a little guidance."]
				},
				{
					h: "Give away the first third",
					p: ["Pick the decisions that are frequent, reversible and low-risk. Write a short guide for each, hand them over and resist the urge to check every one.", "This is placeholder writing for a demo website. The coach and the advice are fictional."]
				}
			]
		},
		{
			slug: "quarterly-reviews",
			title: "How to run a quarterly review people do not dread",
			category: "Teams",
			dek: "A simple, ninety-minute format that turns reviews into honest, useful conversations.",
			date: "21 October 2026",
			iso: "2026-10-21",
			read: "5 min read",
			photo: "team-table-2",
			alt: "A team in discussion around a meeting table",
			body: [
				{ p: ["Quarterly reviews have a reputation problem. They run long, they feel like exams, and the most important truths are said in the car park afterwards.", "A good review is short, structured and safe enough for people to say what is not working."] },
				{
					h: "The ninety-minute format",
					p: ["Fifteen minutes on what moved. Thirty minutes on what stalled and why, with no blame. Thirty minutes on what changes for next quarter. Fifteen minutes to agree owners and dates."]
				},
				{
					h: "Make it safe to be honest",
					p: ["The leader speaks last. Every stalled priority is treated as a learning, not a failure. And decisions are written down before anyone leaves the room.", "This is a placeholder article for a demo website. The coach and examples are fictional."]
				}
			]
		},
		{
			slug: "delegation",
			title: "Delegation is not dumping",
			category: "Leadership",
			dek: "The difference between handing over work and handing over ownership, and why it matters.",
			date: "7 October 2026",
			iso: "2026-10-07",
			read: "4 min read",
			photo: "meeting-notes",
			alt: "A woman taking notes during a meeting",
			body: [
				{ p: ["Many leaders tell me delegation does not work for them. When we look closer, they have been handing over tasks, not outcomes. The person receives the work but none of the context or authority to do it well."] },
				{
					h: "Hand over the why",
					p: ["Explain what good looks like and why it matters. Agree how often you will check in, and what decisions are theirs to make without asking."]
				},
				{
					h: "Expect a different way",
					p: ["If it gets done well but differently, that is success. Correct only what affects the outcome, not the style.", "This is placeholder writing for a demo website. The coach and the advice are fictional."]
				}
			]
		},
		{
			slug: "what-a-good-workshop-leaves-behind",
			title: "What a good workshop leaves behind",
			category: "Teams",
			dek: "Sticky notes fade. Decisions, owners and a follow-up date are what make a workshop worth the day.",
			date: "23 September 2026",
			iso: "2026-09-23",
			read: "3 min read",
			photo: "team-room",
			alt: "A team working together in a bright office",
			body: [{ p: ["The energy at the end of a good workshop is real, but it fades within a week. What lasts is what you write down and who agrees to carry it."] }, {
				h: "Three things to leave with",
				p: ["A short list of decisions made in the room. A named owner and date for each. And a follow-up session already in the calendar, so the work has somewhere to report back.", "This is a placeholder article for a demo website. The coach and examples are fictional."]
			}]
		}
	];
	// src/scripts/assistant.ts
	const START = [
		"What coaching do you offer?",
		"How does booking work?",
		"Do you speak at events?",
		"Is Amara a real coach?"
	];
	const clean = (s) => ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9₦,.?/\s-]/g, " ").replace(/\s+/g, " ")} `;
	const has = (q, re) => re.test(q);
	const svc = (id) => services.find((s) => s.id === id);
	const DEMO_NOTE = "This is a demo site, so the coach is fictional and no real bookings are taken.";
	function answer(raw, _ctx, memory) {
		const q = clean(raw);
		const words = q.trim().split(" ").length;
		const reply = (text, more = {}) => ({
			text,
			next: START,
			...more,
			memory: {
				...memory,
				...more.memory
			}
		});
		if (has(q, /\b(suicid\w*|kill (myself|me)|end my life|self.?harm|hurt myself|want to die|crisis|emergency|abuse|unsafe)\b/)) return reply("I am sorry you are going through this. Coaching is not the right support in a crisis. If you are in danger or thinking of harming yourself, please call 112 (Nigeria emergency number) now, or reach out to a doctor, a trusted person or a mental health professional near you.", { next: ["What coaching do you offer?"] });
		if (has(q, /\b(therap(y|ist)|depress\w*|anxiety|mental health|counsel(l)?ing)\b/)) return reply("Coaching focuses on work, leadership and business decisions. It is not therapy and does not replace support from a qualified mental health professional, who is the right person for anything affecting your wellbeing.", { links: [{ key: "faq" }] });
		if (has(q, /^ (hi|hello|hey|good (morning|afternoon|evening)|howdy)\b/) && words < 5) return reply("Hello! I can explain the coaching services, speaking and workshops, sample fees, or how the booking flow works. Where would you like to start?");
		if (has(q, /\b(thanks?|thank you|great|perfect|ok(ay)?|cool)\b/) && words < 5) return reply("You are welcome. Ask anything else, or try the booking demo whenever you like.", { links: [{ key: "book" }] });
		if (has(q, /\b(are you (an? )?(ai|bot|robot|human|real person|chatgpt)|what are you|who are you)\b/)) return reply("I am a scripted demo assistant. I answer from the information on this website, and nothing you type is sent or saved. In a live version, a real assistant or the coach's team would answer here.");
		if (has(q, /\b(real|fake|fictional|demo|legit|genuine|exist)\b/)) return reply(`Amara Obi is a placeholder name for a fictional coach. This website is a demo concept by Em & A Studios, so the credentials, client stories, results, events and contact details are all placeholders. ${DEMO_NOTE}`, { links: [{ key: "about" }] });
		if (has(q, /\b(what can you|help with|what do you know|options|menu)\b/)) return reply("I can tell you about the four coaching services, who the coach works with, the approach, speaking topics and workshops, sample fees, how the booking demo works, and where to find client stories and journal articles.");
		const named = has(q, /\bstrateg/) ? "strategy" : has(q, /\bleader/) ? "leadership" : has(q, /\bfounder/) ? "founders" : has(q, /\bworkshop/) ? "workshops" : memory.topic;
		if (has(q, /\b(what happens|includ\w*|what do i get|deliverables?|whats in)\b/) && named && services.some((s) => s.id === named)) return reply(`${svc(named).title} includes: ${svc(named).includes.join("; ")}.`, { links: [{ key: `svc:${named}` }, { key: "book" }] });
		if (has(q, /\b(strateg\w*|business plan|one.?page|growth plan|sme)\b/) && !has(q, /\bsession\b/)) return reply(`${svc("strategy").title}: ${svc("strategy").short} It runs as a ${svc("strategy").length.toLowerCase()}, ${svc("strategy").format.toLowerCase()}. Sample fee: ${svc("strategy").price}.`, {
			links: [{ key: "svc:strategy" }, {
				key: "book",
				label: "Book a strategy session"
			}],
			next: ["What happens in the strategy sprint?", "How does booking work?"],
			memory: { topic: "strategy" }
		});
		if (has(q, /\b(leader\w*|manag\w*|promot\w*|executive|1:1|one.to.one|career)\b/)) return reply(`${svc("leadership").title}: ${svc("leadership").short} Programmes run for ${svc("leadership").length.toLowerCase()}, mostly online. Sample fee: ${svc("leadership").price}.`, {
			links: [{ key: "svc:leadership" }, {
				key: "post:leading-former-peers",
				label: "Read: Leading former peers"
			}],
			next: ["What does leadership coaching include?", "How does booking work?"],
			memory: { topic: "leadership" }
		});
		if (has(q, /\b(founder\w*|start.?up|co.?founder|entrepreneur\w*|investor\w*|retainer)\b/)) return reply(`${svc("founders").title}: ${svc("founders").short} It is a monthly retainer with two sessions a month. Sample fee: ${svc("founders").price}.`, {
			links: [{ key: "svc:founders" }, {
				key: "post:founder-fatigue",
				label: "Read: Founder fatigue"
			}],
			next: ["What does founder support include?", "How does booking work?"],
			memory: { topic: "founders" }
		});
		if (has(q, /\b(speak\w*|keynote|talks?|conference|panel|fireside|event\w*|mc)\b/)) return reply(`The coach speaks on ${talks.map((t) => t.title.toLowerCase()).slice(0, 3).join(", ")} and more, as keynotes, panels and firesides. The next sample event listed is "${events[0].title}" on ${events[0].day} ${events[0].month} ${events[0].year}, which is a placeholder.`, {
			links: [{ key: "speaking" }, { key: "enquire" }],
			memory: { topic: "workshops" }
		});
		if (has(q, /\b(workshops?|team\w*|offsite|retreat|training|facilitat\w*|organi[sz]ation)\b/)) return reply(`${svc("workshops").title}: ${svc("workshops").short} Half-day, full-day and offsite formats work for 10 to 300 people. Sample fee: ${svc("workshops").price}.`, {
			links: [{ key: "svc:workshops" }, {
				key: "enquire",
				label: "Send a speaking enquiry"
			}],
			memory: { topic: "workshops" }
		});
		if (has(q, /\b(services?|coaching|what do you (do|offer)|offer|help me)\b/)) return reply(`There are four ways to work together: ${services.map((s) => s.title.toLowerCase()).join(", ")}. Most people start with a free 30-minute discovery call.`, { links: [{ key: "coaching" }, { key: "discovery" }] });
		if (has(q, /\b(price|prices|pricing|cost|fees?|how much|rates?|₦|naira|expensive|afford\w*|pay\w*)\b/)) return reply(`All fees on this demo are sample prices. Discovery calls are free; ${sessions.filter((s) => s.price !== "Free").map((s) => `${s.title.toLowerCase()} ${s.price.replace(" (sample)", "")}`).join(", ")}. Packages are listed on the coaching page. No payment is taken anywhere on this site.`, { links: [{ key: "coaching" }, { key: "book" }] });
		if (has(q, /\b(discovery|free call|first call|intro call|fit)\b/)) return reply("The discovery call is a free 30-minute conversation to understand where you are and whether coaching is the right next step. In the demo you can pick a time and see the confirmation, but nothing is actually booked.", { links: [{ key: "discovery" }] });
		if (has(q, /\b(book\w*|appointment|schedule|availability|available|slot|calendar|session)\b/)) return reply(`Booking has four quick steps: choose a session, pick how to meet and an open time, add your details, then review and confirm. ${DEMO_NOTE} Nothing you enter is sent or stored, so feel free to use made-up details.`, {
			links: [{ key: "book" }],
			next: ["What is a discovery call?", "What are the fees?"]
		});
		if (has(q, /\b(cancel\w*|reschedul\w*|refund\w*|change my)\b/)) return reply("The sample policy is that sessions can be moved free of charge up to 48 hours before. Because this is a demo, there are no real bookings to change.", { links: [{ key: "faq" }] });
		if (has(q, /\b(online|virtual|zoom|remote|in person|video|abuja|port harcourt|outside lagos|diaspora|abroad)\b/)) return reply("Most coaching works well online by video, so clients anywhere can join. In-person sessions would be at a placeholder studio in Lekki, Lagos, and workshops can travel across Nigeria.", { links: [{ key: "contact" }] });
		if (has(q, /\b(stor(y|ies)|testimonials?|reviews?|results?|clients?|case stud\w*)\b/)) return reply(`The client stories page has ${stories.length} placeholder stories, such as ${stories[0].name} (${stories[0].role.toLowerCase()}). They are fictional examples, and the outcomes are illustrative, not real results.`, { links: [{ key: "stories" }] });
		if (has(q, /\b(journal|blog|articles?|read\w*|writing)\b/)) return reply(`The journal has ${articles.length} placeholder articles on strategy, leadership, founders and teams. A good first read is "${articles[0].title}".`, { links: [{ key: "journal" }, { key: `post:${articles[0].slug}` }] });
		if (has(q, /\b(approach|method|process|how (do|does) (it|coaching) work)\b/)) return reply("The approach has four steps: Listen, Clarify, Plan and Practise. It starts with a free discovery call and keeps plans simple, with a few priorities and a rhythm for review.", { links: [{ key: "approach" }] });
		if (has(q, /\b(who (do|does) you work|who is it for|ideal client|work with)\b/)) return reply("The coach works with founders in their first five years, new and growing leaders, owner-led businesses and teams or organisations looking for workshops.", { links: [{ key: "coaching" }] });
		if (has(q, /\b(about|background|experience|credentials?|qualifi\w*|certified|who is amara|bio)\b/)) return reply(`The About page tells the coach's placeholder story: years in strategy and operations before coaching. The credentials there are marked as samples. ${DEMO_NOTE}`, { links: [{ key: "about" }] });
		if (has(q, /\b(contact|email|phone|call|reach|whatsapp|address|where|location|hours)\b/)) return reply("Contact details on this site are placeholders. The contact form works as a demo: it checks what you type and shows a confirmation, but nothing is sent.", { links: [{ key: "contact" }] });
		if (has(q, /\b(privacy|data|personal information|stored|saved|cookies)\b/)) return reply("Nothing you type on this demo site is sent or saved. The booking and contact forms clear themselves after the confirmation, and this chat is forgotten when you leave the page.", { links: [{ key: "faq" }] });
		return reply("I am not sure I understood that. I can help with the coaching services, speaking and workshops, sample fees or the booking demo. You can also browse the common questions.", { links: [{ key: "faq" }, { key: "coaching" }] });
	}
	// src/scripts/chat.ts
	const fresh = () => ({
		open: false,
		next: START,
		memory: {},
		lines: [{ text: "Hello, and welcome. I am a scripted demo assistant for this coaching website template. I can explain the coaching services, speaking and workshops, how booking works, or point you to client stories and the journal. What would you like to know?" }]
	});
	/** Chat panel, on every page. Nothing typed is sent or stored. */
	function initChat() {
		const root = one("[data-chat]");
		const get = (name) => one(`[data-chat-${name}]`, root);
		const panel = get("panel");
		const opener = get("open");
		const log = get("log");
		const quick = get("quick");
		const form = get("form");
		const input = one("input", form);
		const parts = get("parts").content;
		let wait = 0;
		let state = fresh();
		const end = () => {
			log.scrollTop = log.scrollHeight;
		};
		const leave = (a) => {
			a.addEventListener("click", () => {
				if (innerWidth < 900 || /book|contact|enquire/.test(a.getAttribute("href"))) toggle(false, false);
			});
			return a;
		};
		const link = ({ key, label }) => {
			const a = parts.querySelector(`[data-link="${key}"]`)?.cloneNode(true);
			if (a && label) a.textContent = label;
			return a && leave(a);
		};
		const draw = (line) => {
			const div = Object.assign(document.createElement("div"), { className: line.me ? "msg me" : "msg" });
			const p = document.createElement("p");
			p.append(Object.assign(document.createElement("span"), {
				className: "sr",
				textContent: line.me ? "You: " : "Assistant: "
			}), line.text);
			div.append(p);
			if (line.links?.length) {
				const row = Object.assign(document.createElement("div"), { className: "msg-links" });
				row.append(...line.links.map(link).filter((a) => !!a));
				div.append(row);
			}
			log.append(div);
			return div;
		};
		const drawQuick = () => quick.replaceChildren(...state.next.slice(0, 4).map((text) => {
			const b = Object.assign(document.createElement("button"), {
				type: "button",
				textContent: text
			});
			b.addEventListener("click", () => {
				ask(text);
				(matchMedia("(pointer: coarse)").matches ? log : input).focus({ preventScroll: true });
			});
			return b;
		}));
		function toggle(open, focus = true) {
			state.open = open;
			panel.hidden = !open;
			root.classList.toggle("is-open", open);
			opener.setAttribute("aria-expanded", String(open));
			if (open) end();
			if (focus) (open ? input : opener).focus({ preventScroll: true });
		}
		function ask(text) {
			if (wait) return;
			const here = location.pathname;
			const { next, memory, ...line } = answer(text, { here }, state.memory);
			draw({
				me: true,
				text
			});
			state = {
				...state,
				next,
				memory,
				page: here,
				lines: [
					...state.lines,
					{
						me: true,
						text
					},
					line
				]
			};
			log.classList.add("typing");
			end();
			wait = setTimeout(() => {
				wait = 0;
				log.classList.remove("typing");
				const div = draw(line);
				drawQuick();
				log.scrollTop = Math.min(log.scrollHeight, div.offsetTop - log.offsetTop - 64);
			}, calm() ? 0 : 450);
		}
		opener.addEventListener("click", () => toggle(true));
		get("close").addEventListener("click", () => toggle(false));
		get("reset").addEventListener("click", () => {
			clearTimeout(wait);
			wait = 0;
			state = {
				...fresh(),
				open: true
			};
			log.classList.remove("typing");
			log.replaceChildren();
			state.lines.forEach(draw);
			drawQuick();
			input.focus({ preventScroll: true });
		});
		document.addEventListener("keydown", (e) => {
			if (e.key !== "Escape" || !state.open || !(panel.contains(document.activeElement) || document.activeElement === document.body)) return;
			e.stopPropagation();
			toggle(false);
		}, true);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const text = input.value.trim();
			if (!text || wait) return;
			input.value = "";
			ask(text);
		});
		state.lines.forEach(draw);
		drawQuick();
		if (state.open && innerWidth >= 900) toggle(true, false);
	}
	// ../out/tmp/live.ts
	initShell();
	initPage();
	initChat();
})();
