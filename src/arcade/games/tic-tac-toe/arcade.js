// src/engine/worker.ts?worker&inline
var e = "(function(){function e({size:e,run:t}){let n=[],r=[[0,1],[1,0],[1,1],[1,-1]];for(let i=0;i<e;i++)for(let a=0;a<e;a++)for(let[o,s]of r){let r=i+o*(t-1),c=a+s*(t-1);r>=e||c>=e||c<0||n.push(Array.from({length:t},(t,n)=>(i+o*n)*e+a+s*n))}return{lines:n,linesThrough:Array.from({length:e*e},(e,t)=>n.flatMap((e,n)=>e.includes(t)?[n]:[]))}}function t(e,t){let n=new Int32Array(e),r=t;for(let t=0;t<e;t++){r=r+0x6d2b79f5|0;let e=Math.imul(r^r>>>15,1|r);e=e+Math.imul(e^e>>>7,61|e)^e,n[t]=e^e>>>14}return n}var n=class{rules;cells;lines;stones=0;turn=0;winner=null;hash=0;check=0;linesThrough;filled;open;balance=0;worth;hashes;checks;constructor(n,r=[]){this.rules=n;let{lines:i,linesThrough:a}=e(n),o=n.size*n.size;this.lines=i,this.linesThrough=a,this.cells=new Int8Array(o).fill(-1),this.filled=[new Uint8Array(i.length),new Uint8Array(i.length)],this.open=i.length,this.worth=Int32Array.from({length:n.run+1},(e,t)=>t===0?0:6**(t-1)),this.hashes=t(o*2,1),this.checks=t(o*2,2);for(let e of r)this.play(e)}get squares(){return this.cells.length}get empties(){return this.cells.length-this.stones}get dead(){return this.open===0}play(e){let t=this.turn,n=this.filled[t],r=this.filled[t^1],i=t===0?1:-1;for(let a of this.linesThrough[e]){let e=n[a]++;r[a]===0?(this.balance+=i*(this.worth[e+1]-this.worth[e]),e+1===this.rules.run&&(this.winner=t)):e===0&&(this.balance+=i*this.worth[r[a]],this.open--)}this.cells[e]=t,this.stones++,this.toggle(e,t)}undo(e){let t=this.cells[e],n=this.filled[t],r=this.filled[t^1],i=t===0?1:-1;for(let t of this.linesThrough[e]){let e=--n[t];r[t]===0?this.balance-=i*(this.worth[e+1]-this.worth[e]):e===0&&(this.balance-=i*this.worth[r[t]],this.open++)}this.cells[e]=-1,this.stones--,this.winner=null,this.toggle(e,t)}toggle(e,t){this.turn^=1,this.hash^=this.hashes[e*2+t],this.check^=this.checks[e*2+t]}estimate(){return this.turn===0?this.balance:-this.balance}lostScore(){return this.stones-1e6}urgency(e){let t=this.filled[this.turn],n=this.filled[this.turn^1],r=0;for(let i of this.linesThrough[e])n[i]===0?r+=2*this.worth[t[i]+1]:t[i]===0&&(r+=this.worth[n[i]+1]);return r}winningLine(){let{winner:e}=this;return e===null?null:this.lines.find(t=>t.every(t=>this.cells[t]===e))??null}};function r(e){return Math.abs(e)>9e5}let i={none:0,exact:1,atLeast:2,atMost:3},a=2**19;var o=class{checks=new Int32Array(a);scores=new Int32Array(a);depths=new Uint8Array(a);bounds=new Uint8Array(a);movesPlayed=new Uint8Array(a);find(e){let t=e.hash&a-1;return this.bounds[t]!==i.none&&this.checks[t]===e.check?t:-1}store(e,t,n,r,i){let o=e.hash&a-1;this.checks[o]=e.check,this.scores[o]=n,this.depths[o]=t,this.bounds[o]=r,this.movesPlayed[o]=i}score(e){return this.scores[e]}depth(e){return this.depths[e]}bound(e){return this.bounds[e]}move(e){return this.movesPlayed[e]}},s=class extends Error{},c=class{position;options;positions=0;outOfTime=()=>!1;table;constructor(e,t){this.position=e,this.options=t,this.table=t.memory?new o:null}*deepen({maxDepth:e,outOfTime:t=()=>!1}){let n=Math.min(e,this.position.empties);for(let e=1;e<=n;e++){this.outOfTime=e===1?()=>!1:t;let n;try{n=this.lookAhead(e)}catch(e){if(e instanceof s)return;throw e}if(yield n,n.complete||r(l(n.scores).score))return}}lookAhead(e){let{position:t}=this,n=Math.min(e,t.empties);this.positions=0;let i=[],a=[];try{for(let e of this.moves(-1))t.play(e),a.push(e),i.push({cell:e,score:0-this.negamax(n-1,-2e6,2e6,a)}),t.undo(e),a.pop()}catch(e){for(;a.length>0;)t.undo(a.pop());throw e}let o=n===t.empties||i.every(({score:e})=>r(e));return{depth:n,positions:this.positions,scores:i,complete:o}}negamax(e,t,n,r){let{position:a,table:o}=this,{pruning:c}=this.options;if(++this.positions%2048==0&&this.outOfTime())throw new s;if(a.winner!==null)return a.lostScore();if(a.empties===0||c&&a.dead)return 0;if(e===0)return a.estimate();let l=o?o.find(a):-1;if(o&&l>=0&&o.depth(l)===e){let e=o.score(l),r=o.bound(l);if(r===i.exact||r===i.atLeast&&e>=n||r===i.atMost&&e<=t)return e}let u=-2e6,d=-1,f=t;for(let t of this.moves(o&&l>=0?o.move(l):-1)){a.play(t),r.push(t);let i=0-this.negamax(e-1,-n,-f,r);if(a.undo(t),r.pop(),i>u&&(u=i,d=t),c&&(f=Math.max(f,i))>=n)break}return o?.store(a,e,u,u<=t?i.atMost:u>=n?i.atLeast:i.exact,d),u}moves(e){let{position:t}=this,n=[];for(let e=0;e<t.squares;e++)t.cells[e]<0&&n.push(e);if(!this.options.pruning)return n;let r=new Map(n.map(n=>[n,n===e?1e9:t.urgency(n)]));return n.sort((e,t)=>r.get(t)-r.get(e))}};function l(e){return e.reduce((e,t)=>t.score>e.score?t:e)}function u(e){let t=l(e).score;return e.filter(({score:e})=>e===t).map(({cell:e})=>e)}let d={easy:{depth:1,slips:1/3},medium:{depth:2,slips:1/8},hard:{depth:4,slips:0},max:{depth:1/0,slips:0}},f={moveMs:3e3,hintMs:1e3,comparePositions:1e6};function p(e){let t=e|0;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return(((e=e+Math.imul(e^e>>>7,61|e)^e)^e>>>14)>>>0)/2**32}}function m(e,t){return e[Math.floor(t()*e.length)]}function h(e,{plan:t,options:r,budgetMs:i,seed:a},o){let s=p(a),l=performance.now()+i,d=new n(e.rules,e.moves),f=null,h=0,g=new c(d,r).deepen({maxDepth:t.depth,outOfTime:()=>performance.now()>l});for(let e of g)f=e,h+=e.positions,o({depth:e.depth,positions:h});if(!f)throw Error(`Asked for a move on a full board`);let _=s()<t.slips;return{cell:_?m(f.scores,s).cell:m(u(f.scores),s),slipped:_,positions:h,last:f}}let g={pruning:!0,memory:!0},_=[{pruning:!1,memory:!1},{pruning:!1,memory:!0},{pruning:!0,memory:!1},g];function v(e,t){let n=1,r=0;for(let i=1;i<=e;i++)if(n*=e-i+1,(r+=n)>t)return Math.max(1,i-1);return e}function y({rules:e,moves:t},r){let i=new n(e,t),a=v(i.empties,r),o=_.map(e=>({options:e,look:new c(i,e).lookAhead(a)})),s=o.map(({look:e})=>[...e.scores].sort((e,t)=>e.cell-t.cell).map(({score:e})=>e).join());return{depth:a,complete:o[0].look.complete,contenders:o.map(({options:e,look:t})=>({options:e,positions:t.positions})),agree:s.every(e=>e===s[0])}}function b(e,t,n=()=>{}){switch(e.kind){case`move`:{let{level:r,options:i,seed:a}=e;return h(e,{plan:d[r],options:i,budgetMs:t.moveMs,seed:a},n)}case`hint`:return h(e,{plan:d.max,options:g,budgetMs:t.hintMs,seed:e.seed},n);case`compare`:return y(e,t.comparePositions)}}let x=self;x.onmessage=({data:e})=>{let t=b(e,f,e=>x.postMessage({kind:`progress`,progress:e}));x.postMessage({kind:`answer`,answer:t})}})();", t = typeof self < "u" && self.Blob && new Blob(["(self.URL || self.webkitURL).revokeObjectURL(self.location.href);", e], { type: "text/javascript;charset=utf-8" });
function n(n) {
	let r;
	try {
		if (!(r = t && (self.URL || self.webkitURL).createObjectURL(t))) throw "";
		let e = new Worker(r, { name: n?.name });
		return e.addEventListener("error", () => {
			(self.URL || self.webkitURL).revokeObjectURL(r);
		}), e;
	} catch {
		return new Worker("data:text/javascript;charset=utf-8," + encodeURIComponent(e), { name: n?.name });
	}
}
var r = 9e5, i = 1e6, a = 6;
function o({ size: e, run: t }) {
	let n = [], r = [
		[0, 1],
		[1, 0],
		[1, 1],
		[1, -1]
	];
	for (let i = 0; i < e; i++) for (let a = 0; a < e; a++) for (let [o, s] of r) {
		let r = i + o * (t - 1), c = a + s * (t - 1);
		r >= e || c >= e || c < 0 || n.push(Array.from({ length: t }, (t, n) => (i + o * n) * e + a + s * n));
	}
	return {
		lines: n,
		linesThrough: Array.from({ length: e * e }, (e, t) => n.flatMap((e, n) => e.includes(t) ? [n] : []))
	};
}
function s(e, t) {
	let n = new Int32Array(e), r = t;
	for (let t = 0; t < e; t++) {
		r = r + 0x6d2b79f5 | 0;
		let e = Math.imul(r ^ r >>> 15, 1 | r);
		e = e + Math.imul(e ^ e >>> 7, 61 | e) ^ e, n[t] = e ^ e >>> 14;
	}
	return n;
}
var c = class {
	rules;
	cells;
	lines;
	stones = 0;
	turn = 0;
	winner = null;
	hash = 0;
	check = 0;
	linesThrough;
	filled;
	open;
	balance = 0;
	worth;
	hashes;
	checks;
	constructor(e, t = []) {
		this.rules = e;
		let { lines: n, linesThrough: r } = o(e), i = e.size * e.size;
		this.lines = n, this.linesThrough = r, this.cells = new Int8Array(i).fill(-1), this.filled = [new Uint8Array(n.length), new Uint8Array(n.length)], this.open = n.length, this.worth = Int32Array.from({ length: e.run + 1 }, (e, t) => t === 0 ? 0 : a ** (t - 1)), this.hashes = s(i * 2, 1), this.checks = s(i * 2, 2);
		for (let e of t) this.play(e);
	}
	get squares() {
		return this.cells.length;
	}
	get empties() {
		return this.cells.length - this.stones;
	}
	get dead() {
		return this.open === 0;
	}
	play(e) {
		let t = this.turn, n = this.filled[t], r = this.filled[t ^ 1], i = t === 0 ? 1 : -1;
		for (let a of this.linesThrough[e]) {
			let e = n[a]++;
			r[a] === 0 ? (this.balance += i * (this.worth[e + 1] - this.worth[e]), e + 1 === this.rules.run && (this.winner = t)) : e === 0 && (this.balance += i * this.worth[r[a]], this.open--);
		}
		this.cells[e] = t, this.stones++, this.toggle(e, t);
	}
	undo(e) {
		let t = this.cells[e], n = this.filled[t], r = this.filled[t ^ 1], i = t === 0 ? 1 : -1;
		for (let t of this.linesThrough[e]) {
			let e = --n[t];
			r[t] === 0 ? this.balance -= i * (this.worth[e + 1] - this.worth[e]) : e === 0 && (this.balance -= i * this.worth[r[t]], this.open++);
		}
		this.cells[e] = -1, this.stones--, this.winner = null, this.toggle(e, t);
	}
	toggle(e, t) {
		this.turn ^= 1, this.hash ^= this.hashes[e * 2 + t], this.check ^= this.checks[e * 2 + t];
	}
	estimate() {
		return this.turn === 0 ? this.balance : -this.balance;
	}
	lostScore() {
		return this.stones - i;
	}
	urgency(e) {
		let t = this.filled[this.turn], n = this.filled[this.turn ^ 1], r = 0;
		for (let i of this.linesThrough[e]) n[i] === 0 ? r += 2 * this.worth[t[i] + 1] : t[i] === 0 && (r += this.worth[n[i] + 1]);
		return r;
	}
	winningLine() {
		let { winner: e } = this;
		return e === null ? null : this.lines.find((t) => t.every((t) => this.cells[t] === e)) ?? null;
	}
};
function l(e) {
	return Math.abs(e) > r;
}
function u(e) {
	return i - Math.abs(e);
}
// src/engine/table.ts
var d = {
	none: 0,
	exact: 1,
	atLeast: 2,
	atMost: 3
}, f = 2 ** 19, p = class {
	checks = new Int32Array(f);
	scores = new Int32Array(f);
	depths = new Uint8Array(f);
	bounds = new Uint8Array(f);
	movesPlayed = new Uint8Array(f);
	find(e) {
		let t = e.hash & f - 1;
		return this.bounds[t] !== d.none && this.checks[t] === e.check ? t : -1;
	}
	store(e, t, n, r, i) {
		let a = e.hash & f - 1;
		this.checks[a] = e.check, this.scores[a] = n, this.depths[a] = t, this.bounds[a] = r, this.movesPlayed[a] = i;
	}
	score(e) {
		return this.scores[e];
	}
	depth(e) {
		return this.depths[e];
	}
	bound(e) {
		return this.bounds[e];
	}
	move(e) {
		return this.movesPlayed[e];
	}
}, m = 2e6, h = 2048, g = 1e9, _ = class extends Error {}, v = class {
	position;
	options;
	positions = 0;
	outOfTime = () => !1;
	table;
	constructor(e, t) {
		this.position = e, this.options = t, this.table = t.memory ? new p() : null;
	}
	*deepen({ maxDepth: e, outOfTime: t = () => !1 }) {
		let n = Math.min(e, this.position.empties);
		for (let e = 1; e <= n; e++) {
			this.outOfTime = e === 1 ? () => !1 : t;
			let n;
			try {
				n = this.lookAhead(e);
			} catch (e) {
				if (e instanceof _) return;
				throw e;
			}
			if (yield n, n.complete || l(y(n.scores).score)) return;
		}
	}
	lookAhead(e) {
		let { position: t } = this, n = Math.min(e, t.empties);
		this.positions = 0;
		let r = [], i = [];
		try {
			for (let e of this.moves(-1)) t.play(e), i.push(e), r.push({
				cell: e,
				score: 0 - this.negamax(n - 1, -2e6, m, i)
			}), t.undo(e), i.pop();
		} catch (e) {
			for (; i.length > 0;) t.undo(i.pop());
			throw e;
		}
		let a = n === t.empties || r.every(({ score: e }) => l(e));
		return {
			depth: n,
			positions: this.positions,
			scores: r,
			complete: a
		};
	}
	negamax(e, t, n, r) {
		let { position: i, table: a } = this, { pruning: o } = this.options;
		if (++this.positions % h === 0 && this.outOfTime()) throw new _();
		if (i.winner !== null) return i.lostScore();
		if (i.empties === 0 || o && i.dead) return 0;
		if (e === 0) return i.estimate();
		let s = a ? a.find(i) : -1;
		if (a && s >= 0 && a.depth(s) === e) {
			let e = a.score(s), r = a.bound(s);
			if (r === d.exact || r === d.atLeast && e >= n || r === d.atMost && e <= t) return e;
		}
		let c = -2e6, l = -1, u = t;
		for (let t of this.moves(a && s >= 0 ? a.move(s) : -1)) {
			i.play(t), r.push(t);
			let a = 0 - this.negamax(e - 1, -n, -u, r);
			if (i.undo(t), r.pop(), a > c && (c = a, l = t), o && (u = Math.max(u, a)) >= n) break;
		}
		return a?.store(i, e, c, c <= t ? d.atMost : c >= n ? d.atLeast : d.exact, l), c;
	}
	moves(e) {
		let { position: t } = this, n = [];
		for (let e = 0; e < t.squares; e++) t.cells[e] < 0 && n.push(e);
		if (!this.options.pruning) return n;
		let r = new Map(n.map((n) => [n, n === e ? g : t.urgency(n)]));
		return n.sort((e, t) => r.get(t) - r.get(e));
	}
};
function y(e) {
	return e.reduce((e, t) => t.score > e.score ? t : e);
}
// src/game.ts
function b(e, t) {
	return {
		rules: e,
		starter: t,
		moves: []
	};
}
function x(e, t) {
	return t === 0 ? e.starter : e.starter === "you" ? "ai" : "you";
}
function S(e) {
	let t = new c(e.rules, e.moves), n = t.winningLine();
	return n && t.winner !== null ? {
		kind: "won",
		by: x(e, t.winner),
		line: n
	} : t.empties === 0 ? { kind: "draw" } : {
		kind: "playing",
		turn: x(e, t.turn)
	};
}
function C(e, t) {
	return !(Number.isInteger(t) && t >= 0 && t < e.rules.size ** 2) || e.moves.includes(t) || S(e).kind !== "playing" ? e : {
		...e,
		moves: [...e.moves, t]
	};
}
function w(e, t) {
	return t % 2 == 0 == (e.starter === "you");
}
function ee(e) {
	let t = e.moves.findLastIndex((t, n) => w(e, n));
	return t < 0 ? e : {
		...e,
		moves: e.moves.slice(0, t)
	};
}
function te(e) {
	let t = e.moves.findLastIndex((t, n) => !w(e, n));
	return t < 0 ? null : e.moves.slice(0, t);
}
// src/opponents.ts
var T = {
	easy: {
		name: "Biscuit",
		endings: {
			lost: "You lost! To me!",
			won: "You won! Yay!",
			draw: "A draw! High five!"
		},
		lines: {
			greet: [
				"Hi! I'm Biscuit! Are you the one who needed the easy level?",
				"Hello! I think one whole move ahead. How many do you do?",
				"Nobody picks me by accident. Welcome!"
			],
			saga: [
				"Hi! I'm Biscuit! Have we met?",
				"Hi! I'm Biscuit! You look like someone I played once. They weren't very good.",
				"Ooh, a new person! The last few all played exactly like you. Poor things.",
				"I found a note that says 'you've played this one before'. It's in my handwriting!",
				"The note now says 'STOP INTRODUCING YOURSELF'. Anyway! I'm Biscuit!"
			],
			chatter: [
				"I'm going here because it looked lonely.",
				"Are you letting me win? It's hard to tell with you.",
				"I like your move! I don't know why you did it, but I like it.",
				"My strategy is called vibes.",
				"I closed my eyes for that one. Did you, for yours?",
				"Wait. Which one am I?",
				"You look so serious! It's noughts and crosses!"
			],
			slip: [
				"Oops, I was looking at a cloud.",
				"I meant to put that somewhere else. Or did I? I did.",
				"My hand slipped. I don't have hands.",
				"That was a mistake. Please lose anyway, it'd be so funny."
			],
			block: [
				"Oh! Were you about to win there? Sorry! Not sorry!",
				"I put mine in your spot. We're sharing!",
				"Was that your whole plan? It was so cute."
			],
			denied: ["Hey, I was going to go there!", "You blocked me! So you ARE paying attention."],
			missedWin: ["Wait, couldn't you have won at {where}? I thought you were being nice!", "You left {where} open and that was the winning one! Even I saw it! Afterwards!"],
			missedBlock: ["You left {where} open! I thought it was a trap! It was just open!", "I won! It was at {where} the whole time! Did you not want it?"],
			fork: ["I had two ways to win! I only found out just now!", "You blocked one and there was another one! I'm as shocked as you are!"],
			win: [
				"I won?! I only look ONE move ahead!",
				"Does this mean you're the easy level now?",
				"Yay! Wait, did you mean to do that?",
				"Don't be sad. I'll have forgotten this in a minute. You won't.",
				"I'd like to thank my circles. And you, mostly you.",
				"Is this what winning feels like? It feels like you losing!"
			],
			winAgain: ["That's {losses} for me! Is there a level below me? Asking for you.", "{losses} wins! I'm starting to think I'm clever. Please fix that."],
			loss: [
				[
					"You did it! You beat a biscuit!",
					"I'm not upset.",
					"I'm a LITTLE upset.",
					"OK it's gone. Hi! I'm Biscuit! Want to play?"
				],
				[
					"Oh no. I lost.",
					"But I had such a good feeling!",
					"It was hunger. It's always hunger.",
					"Again! Again! I'll look TWO moves ahead! (I can't.)"
				],
				[
					"You won! Put it on your résumé!",
					"'Defeated a biscuit.'",
					"They'll ask about it in the interview.",
					"Play me again, you'll want a reference."
				]
			],
			draw: [
				"A tie! We're exactly as clever as each other!",
				"Nobody won! I'm thrilled! Why aren't you thrilled?",
				"A draw, against me? Should we tell anyone?"
			],
			hint: [
				"You asked for help? Against ME?",
				"Ooh, who told you that one? It wasn't me.",
				"A hint! On easy! I'm honored."
			],
			undo: ["Did time just go backwards? Do it again!", "I saw nothing. I usually do."],
			waiting: ["Are you thinking? What's it like?", "It's your turn! I checked twice, because I forgot the first time."],
			wake: [
				"I'm awake! Who won?",
				"I had a dream you made a good move. Anyway!",
				"Wha? Oh, hi! I'm Biscuit!"
			]
		}
	},
	medium: {
		name: "Spike",
		endings: {
			lost: "You lost to a plant",
			won: "You won. Allegedly.",
			draw: "A draw. I let you."
		},
		lines: {
			greet: [
				"Spike. I read half a book on this. You're in trouble.",
				"Spike. Undefeated, if you don't count the defeats.",
				"They call me medium. I prefer 'large, but humble'."
			],
			saga: [
				"Back for more? Good. I've started chapter three.",
				"Chapter four says 'control the center'. It doesn't say of what.",
				"Chapter five is just a photo of the author. Powerful stuff.",
				"I've found out it's a book about chess. Changes nothing.",
				"Finished the book. The last page says 'have fun'. Disgusting."
			],
			chatter: [
				"That's called positioning. Look it up. I'm going to.",
				"Bold of you. Wrong, but bold.",
				"I've seen better moves from a potted plant. I AM the potted plant.",
				"Keep going. I love a slow collapse.",
				"You had the whole board, and you went there.",
				"That move had no plan behind it. Takes one to know one.",
				"I'm in your head now. Roomy in here."
			],
			slip: [
				"That was a test. You're supposed to look impressed.",
				"Meant that. It's called misdirection.",
				"The sun was in my eyes.",
				"Forget you saw that."
			],
			worried: [
				"OK, nobody panic. Nobody. Especially me.",
				"I see what you're doing, and I'd like you to stop.",
				"Is it hot in here? I'm a cactus and I'm asking."
			],
			block: [
				"Denied. Straight off the spikes.",
				"You thought I'd miss that? I nearly did. But I didn't.",
				"Nice try. I've put a cactus in it."
			],
			denied: ["Lucky block. You don't even know why you did it.", "Fine. I've got other squares."],
			missedWin: ["You had the win at {where}. You HAD it. I'm embarrassed for both of us.", "Uh, {where} was the winning move. I was sweating. I don't even sweat."],
			missedBlock: ["I left {where} wide open and you waved me through. Like a crossing guard.", "All you had to do was block {where}. That's page one. I've READ page one."],
			fork: ["Two threats, one of you. That's in the book. Probably.", "You blocked one. I had a spare. Always carry a spare."],
			win: [
				"And THAT is two moves of foresight.",
				"Sit down. Hydrate. Think about it.",
				"You just got beaten by a houseplant. Say it out loud.",
				"I'd offer you tips, but I only know the one.",
				"I don't even have a brain. I have a middle.",
				"Go tell your friends. Or don't. I'll tell them."
			],
			winAgain: ["That's {losses}. At this point you're my cardio.", "{losses} wins. I'm going to need a bigger pot."],
			loss: [
				[
					"I was going easy on you.",
					"Ask anyone.",
					"Don't ask anyone.",
					"Rematch. Now. I wasn't even using my good arm."
				],
				[
					"Nope. Doesn't count.",
					"The board was tilted.",
					"My elbow's been bad.",
					"I don't have elbows. THAT'S how bad. Rematch."
				],
				[
					"Best of three.",
					"Best of five.",
					"Best of however many it takes.",
					"I'm not crying. That's just water. I store it."
				]
			],
			draw: [
				"A draw goes to whoever wanted it more. Me.",
				"You tied with a cactus. Big day for you.",
				"Nobody won, but I looked better doing it."
			],
			hint: ["Calling for backup? Against a plant?", "Ooh, phoning a friend. Couldn't be me. No phone. No friends."],
			undo: ["Undo? In front of everyone?", "Sure, take it back. The shame stays."],
			waiting: ["I've grown an inch waiting for you.", "Take your time. I only need water once a month."],
			wake: ["I wasn't asleep. I was photosynthesizing.", "Huh? Yes. Chapter nine. I'm up."]
		}
	},
	hard: {
		name: "Beatrix",
		endings: {
			lost: "You lost, dear",
			won: "You won. Good heavens.",
			draw: "A draw. How civil.",
			drawSure: "A draw. Don't gloat."
		},
		lines: {
			greet: [
				"Beatrix. Do sit down. This won't take long.",
				"You chose Hard. I do admire confidence when there's no evidence for it.",
				"I look four moves ahead. I've already seen you sigh."
			],
			greetSure: ["I'm Beatrix. I can't lose on this board. I mention it so you can pace yourself.", "A draw is the best you can do here. Do aim for it. It'll be sweet."],
			saga: [
				"Again? Very well. I've begun a report on your progress. It's short.",
				"Your report now says 'tries'. I haven't decided on an adjective.",
				"I read your report to the other owls. They asked who.",
				"I've graded you. It's a letter. We don't usually go that far down the alphabet.",
				"Your report is finished. I've had it framed, as a warning."
			],
			chatter: [
				"Was that your move, or were you resting your finger?",
				"I've made a note of that. It's a sad note.",
				"How interesting. I use the word loosely.",
				"One of us has a plan. I shan't say which.",
				"You play with great freedom. From thought, mostly.",
				"Mistakes are how one learns. You must know a great deal.",
				"How brave, to do that where people can see."
			],
			winning: [
				"You lose in {moves}, dear. Do take your time.",
				"I win in {moves}. I thought you'd like a moment to compose yourself.",
				"It's over in {moves}. There's no way out. I did look, on your behalf."
			],
			countdown: ["{moves} now. Chin up.", "{moves}. I'd put the kettle on."],
			worried: ["Hm. That was competent. Who helped you?", "Oh dear. You may have done something clever. Try not to notice."],
			block: [
				"Owls see very well in the dark, which is where you're playing.",
				"No. But thank you for showing me.",
				"Was that a threat? How sweet."
			],
			denied: ["You noticed. I'm almost proud.", "Good. I was worried you'd nodded off."],
			missedWin: ["You could have won at {where}. I said nothing. It seemed kinder.", "The winning move was {where}. I held my breath. I needn't have."],
			missedBlock: ["I was going to win at {where}. I practically pointed.", "One square would have saved you. {where}. Never mind."],
			fork: ["I had two ways to win and you have one turn. Arithmetic is so unkind.", "You blocked the other one. Beautifully, if that helps."],
			win: [
				"There we are. Do thank your moves. They did most of the work.",
				"I've marked your game. I'm out of red ink.",
				"Don't be discouraged. Be accurate. Then be discouraged.",
				"A pleasure. Mostly mine.",
				"Do come again. I so rarely get to relax.",
				"I'd say you were close, but we'd both know."
			],
			winAgain: ["That makes {losses}. I'd stop counting, to spare you, but I shan't.", "{losses} now. Have you considered a hobby with no opponent?"],
			loss: [[
				"Well played.",
				"I'm perfectly calm.",
				"I have simply never been so insulted in my life.",
				"Sit back down. We are not finished."
			], [
				"Ha. Ha ha.",
				"How amusing. I let you have that.",
				"I did NOT let you have that.",
				"Again. And this time I'll be wearing my glasses."
			]],
			draw: ["A draw. You may tell people we're friends.", "Perfectly adequate. I don't say that often, and I didn't enjoy it."],
			drawSure: [[
				"A draw.",
				"I see.",
				"I've told everyone I was unwell.",
				"Again, please. Quickly, before it gets about."
			], [
				"That's the best result there is against me here.",
				"I'd clap, but I'd rather not.",
				"Once more. I want to see your sleeves."
			]],
			hint: ["Ah, outside help. How refreshingly honest.", "By all means, consult someone. I would, in your position."],
			undo: ["We're rewriting history, are we?", "Have it back. It wasn't doing you any good."],
			waiting: ["I've reread the board. It's still your turn.", "Take all the time you need. It won't help, but take it."],
			wake: ["I was resting my eyes. Your last few moves were very bright.", "Mm? Oh, you moved. How lively."]
		}
	},
	max: {
		name: "Max",
		endings: {
			lost: "You lost. Obviously.",
			won: "You won. Recounting.",
			draw: "A draw. Unacceptable.",
			drawSure: "A draw. Delete this."
		},
		lines: {
			greet: [
				"I am Max. You'll be the delay.",
				"You picked Max. I've opened a file on you. That was the first entry.",
				"I get three seconds a move. You get as long as you like. It won't be enough."
			],
			greetSure: ["I am Max. I can't lose on this board. You're here for the atmosphere.", "Three by three. The best you can do is a draw. I've opened a file, just in case."],
			saga: [
				"Welcome back. Your file has a second page now. It's mostly sighing.",
				"I've renamed your file. It's now called 'examples'.",
				"I showed your file to the other computers. The toaster asked if you were OK.",
				"Your file has won an award. Best comedy.",
				"I've closed your file. There's nothing left to learn. Your move."
			],
			chatter: [
				"I looked at {positions}. None of them flattered you.",
				"I looked {depth} ahead. You looked at the screen.",
				"Your move has been analyzed. It has been forgiven.",
				"I could explain what was wrong with that, but you only have one lifetime.",
				"Interesting choice. I've filed it under 'evidence'.",
				"{positions}, and you still found one I wasn't worried about.",
				"Is that your final answer? It has the feel of one."
			],
			winning: [
				"You lose in {moves}. Take your time.",
				"I win in {moves}. Nothing you do changes that. I checked everything you could do.",
				"This is over in {moves}. I'm telling you now so it isn't a shock.",
				"You've already lost. It takes {moves} to become obvious."
			],
			countdown: [
				"{moves}.",
				"{moves}. Still taking your time, I see.",
				"{moves}. You can look away if you like."
			],
			worried: [
				"Recalculating. Don't read into it.",
				"I can see a way for you to win. I won't be saying where.",
				"You've found something. It had to happen to someone."
			],
			block: [
				"No.",
				"That was the plan? I was hoping for a second page.",
				"Blocked. It was the most interesting thing you've done."
			],
			denied: ["You blocked it. Good. I was getting bored of winning.", "Correct. Don't let it go to your head. There's a queue."],
			missedWin: ["You had a win at {where}. I've saved that moment. I'll be replaying it.", "You could have beaten me at {where}. You'll think about that at 3 AM."],
			missedBlock: ["I needed {where}. I left it in plain sight. You looked right at it.", "One square. {where}. That was the whole exam."],
			fork: ["I had two winning squares and you have one turn. I arranged that some time ago.", "You blocked one of them. I'd like you to feel good about that."],
			win: [
				"You weren't outplayed. That would require you to have played.",
				"Would you like to lose again, or was that representative?",
				"I've seen loading screens put up more of a fight.",
				"Somewhere, a coin is flipping itself and doing better.",
				"I've seen houseplants give me more to think about. You've met Spike.",
				"I'd call that a warm-up, but nothing got warm.",
				"Good game. That was a courtesy. It has expired."
			],
			winAgain: ["That's {losses}. You're not an opponent. You're a benchmark.", "{losses} losses. I admire your commitment to the data set."],
			loss: [
				[
					"No.",
					"No, that's a display error.",
					"I've checked. The display is fine.",
					"Play me again. PLAY ME AGAIN."
				],
				[
					"Congratulations.",
					"I'm fine. My fan is always this loud.",
					"I've deleted the last minute, so this never happened.",
					"Same time now?"
				],
				[
					"Impossible.",
					"I looked at {positions}.",
					"Apparently one of them was THAT.",
					"Again. I'm turning my fan up. This time it's personal."
				]
			],
			draw: [[
				"A draw.",
				"I don't have a word for this feeling. I've searched.",
				"Rematch."
			], ["No winner. One disappointment.", "I meant me. I'm furious. Again."]],
			drawSure: [[
				"A draw.",
				"You played that perfectly.",
				"I hated saying that. Say nothing. Press Rematch."
			], [
				"That's the best result anyone can get here.",
				"I'd like it struck from the record.",
				"I AM the record. Struck. Again."
			]],
			hint: ["You asked me for help against me, and I gave it. That's how worried I am.", "That hint came from me. Think about that."],
			undo: ["You can undo the move. You can't undo the impression.", "Taken back. I've kept a copy."],
			waiting: ["Are you thinking, or is this the strategy?", "I measure your turns in seasons."],
			wake: ["I wasn't sleeping. I was running you at your natural speed.", "You moved. I'd started to redecorate."]
		}
	}
}, ne = {
	greetSure: "pleased",
	winning: "pleased",
	countdown: "pleased",
	block: "pleased",
	missedWin: "pleased",
	missedBlock: "pleased",
	fork: "pleased",
	win: "pleased",
	winAgain: "pleased",
	hint: "pleased",
	undo: "pleased",
	slip: "upset",
	worried: "upset",
	denied: "upset",
	loss: "upset",
	drawSure: "upset",
	wake: "upset",
	waiting: "drowsy"
};
function re(e) {
	return ne[e] ?? "calm";
}
function E({ rules: e, moves: t, starter: n }, r) {
	let { cells: i, lines: a } = new c(e, t), o = r === n ? 0 : 1, s = a.flatMap((e) => {
		let t = e.filter((e) => i[e] !== o);
		return t.length === 1 && i[t[0]] < 0 ? t : [];
	});
	return [...new Set(s)];
}
var ie = (e, t) => ({
	...e,
	moves: e.moves.slice(0, e.moves.length - t)
});
function D(e) {
	for (let t = 1; t <= Math.min(2, e.moves.length); t++) {
		let n = e.moves.length - t;
		if (x(e, n % 2) === "you") return {
			cell: e.moves[n],
			board: ie(e, t)
		};
	}
	return null;
}
function ae(e) {
	let t = D(e);
	if (!t) return null;
	let [n] = E(t.board, "you");
	if (n !== void 0) return {
		cue: "missedWin",
		square: n
	};
	let r = E(t.board, "ai");
	return r.length > 1 ? { cue: "fork" } : {
		cue: "missedBlock",
		square: r[0]
	};
}
function oe(e, t, n) {
	let r = S(e);
	if (r.kind === "playing") throw Error("The game isn't over");
	if (r.kind === "draw") return [{ cue: n ? "drawSure" : "draw" }];
	if (r.by === "you") return [{ cue: "loss" }];
	let i = ae(e), a = { cue: t >= 3 && t % 2 == 1 ? "winAgain" : "win" };
	return i ? [i, a] : [a];
}
function se(e, { cell: t, slipped: n, last: r }, i) {
	if (n) return { cue: "slip" };
	let { score: a } = y(r.scores);
	if (l(a) && a > 0) return { cue: i ? "countdown" : "winning" };
	let o = D(e);
	return o && E(o.board, "you").includes(t) ? {
		cue: "missedWin",
		square: t
	} : l(a) ? { cue: "worried" } : E(e, "you").includes(t) ? { cue: "block" } : o && E(o.board, "ai").includes(o.cell) ? { cue: "denied" } : { cue: "chatter" };
}
var O = [
	"zero",
	"one",
	"two",
	"three",
	"four",
	"five",
	"six",
	"seven",
	"eight",
	"nine",
	"ten"
], k = (e, t) => `${O[e] ?? e.toLocaleString("en-US")} ${t}${e === 1 ? "" : "s"}`;
function A(e, t) {
	let { score: n } = y(e.last.scores);
	return l(n) && n > 0 ? Math.ceil((u(n) - t) / 2) - 1 : 0;
}
function ce(e, { thought: t, stones: n, losses: r, where: i }) {
	let a = t ? A(t, n) : 0, o = {
		positions: t && k(t.positions, "position"),
		depth: t && k(t.last.depth, "move"),
		moves: a > 0 ? k(a, "move") : null,
		losses: O[r] ?? String(r),
		where: i
	}, s = !1, c = e.replace(/\{(\w+)\}/g, (e, t) => (s ||= !o[t], o[t] ?? ""));
	return s ? null : c.replace(/(^|[.!?] )([a-z])/g, (e, t, n) => t + n.toUpperCase());
}
function j(e, t) {
	let n = (typeof e == "string" ? [e] : e).map((e) => ce(e, t));
	return n.every((e) => e !== null) ? n : null;
}
var le = class {
	random;
	told = /* @__PURE__ */ new Set();
	constructor(e) {
		this.random = e;
	}
	say(e, t, n) {
		let { lines: r } = T[e], i = (r[t] ?? r.chatter).filter((e) => j(e, n)), a = i.filter((e) => !this.told.has(e));
		a.length === 0 && (i.forEach((e) => this.told.delete(e)), a = i);
		let o = a[t === "saga" ? 0 : Math.floor(this.random() * a.length)];
		return this.told.add(o), j(o, n);
	}
}, M = {
	lines: [],
	typing: !1
}, ue = 550, de = 900, et = 22, tt = class {
	onChange;
	chat = M;
	waiting = [];
	timer;
	nextId = 1;
	paused = !1;
	constructor(e) {
		this.onChange = e;
	}
	get busy() {
		return this.waiting.length > 0;
	}
	say(e) {
		this.chat.typing && this.send(this.waiting[0]), this.waiting = e, this.type();
	}
	hush() {
		clearTimeout(this.timer), this.waiting = [], this.chat.typing && this.set({
			...this.chat,
			typing: !1
		});
	}
	clear() {
		this.hush(), this.set(M);
	}
	setPaused(e) {
		this.paused = e, clearTimeout(this.timer), e || this.type();
	}
	destroy() {
		this.paused = !0, clearTimeout(this.timer);
	}
	type() {
		clearTimeout(this.timer), this.paused || this.waiting.length === 0 || (this.set({
			...this.chat,
			typing: !0
		}), this.timer = setTimeout(() => this.finish(), ue));
	}
	finish() {
		let [e, ...t] = this.waiting;
		this.waiting = t, this.send(e), t.length > 0 && (this.timer = setTimeout(() => this.type(), de + e.length * et));
	}
	send(e) {
		this.set({
			lines: [...this.chat.lines, {
				id: this.nextId++,
				text: e
			}].slice(-40),
			typing: !1
		});
	}
	set(e) {
		this.chat = e, this.onChange(e);
	}
}, N = {
	easy: {
		depth: 1,
		slips: 1 / 3
	},
	medium: {
		depth: 2,
		slips: 1 / 8
	},
	hard: {
		depth: 4,
		slips: 0
	},
	max: {
		depth: 1e400,
		slips: 0
	}
}, nt = {
	moveMs: 40,
	hintMs: 40,
	comparePositions: 2e4
};
function P(e) {
	let t = e | 0;
	return () => {
		t = t + 0x6d2b79f5 | 0;
		let e = Math.imul(t ^ t >>> 15, 1 | t);
		return (((e = e + Math.imul(e ^ e >>> 7, 61 | e) ^ e) ^ e >>> 14) >>> 0) / 2 ** 32;
	};
}
function F(e, t) {
	return e[Math.floor(t() * e.length)];
}
function I(e, { plan: t, options: n, budgetMs: r, seed: i }, a) {
	let o = P(i), s = performance.now() + r, l = new c(e.rules, e.moves), u = null, d = 0, f = new v(l, n).deepen({
		maxDepth: t.depth,
		outOfTime: () => performance.now() > s
	});
	for (let e of f) u = e, d += e.positions, a({
		depth: e.depth,
		positions: d
	});
	if (!u) throw Error("Asked for a move on a full board");
	let p = o() < t.slips;
	return {
		cell: p ? F(u.scores, o).cell : F(function(e) {
			let t = y(e).score;
			return e.filter(({ score: e }) => e === t).map(({ cell: e }) => e);
		}(u.scores), o),
		slipped: p,
		positions: d,
		last: u
	};
}
var L = {
	pruning: !0,
	memory: !0
}, rt = [
	{
		pruning: !1,
		memory: !1
	},
	{
		pruning: !1,
		memory: !0
	},
	{
		pruning: !0,
		memory: !1
	},
	L
];
function it(e, t) {
	let n = 1, r = 0;
	for (let i = 1; i <= e; i++) if (n *= e - i + 1, (r += n) > t) return Math.max(1, i - 1);
	return e;
}
function at({ rules: e, moves: t }, n) {
	let r = new c(e, t), i = it(r.empties, n), a = rt.map((e) => ({
		options: e,
		look: new v(r, e).lookAhead(i)
	})), o = a.map(({ look: e }) => [...e.scores].sort((e, t) => e.cell - t.cell).map(({ score: e }) => e).join());
	return {
		depth: i,
		complete: a[0].look.complete,
		contenders: a.map(({ options: e, look: t }) => ({
			options: e,
			positions: t.positions
		})),
		agree: o.every((e) => e === o[0])
	};
}
function ot(e, t, n = () => {}) {
	switch (e.kind) {
		case "move": {
			let { level: r, options: i, seed: a } = e;
			return I(e, {
				plan: N[r],
				options: i,
				budgetMs: t.moveMs,
				seed: a
			}, n);
		}
		case "hint": return I(e, {
			plan: N.max,
			options: L,
			budgetMs: t.hintMs,
			seed: e.seed
		}, n);
		case "compare": return at(e, t.comparePositions);
	}
}
// src/engine/client.ts
var R = class extends Error {}, st = class {
	createWorker;
	worker = null;
	workersFail = !1;
	rejectPending = null;
	constructor(e) {
		this.createWorker = e;
	}
	ask(e, t = () => {}) {
		return this.cancel(), new Promise((n, r) => {
			this.rejectPending = r;
			let i = (e) => {
				this.rejectPending = null, n(e);
			}, a = () => i(ot(e, nt, t)), o = this.startWorker();
			if (!o) return a();
			o.onmessage = ({ data: e }) => {
				e.kind === "progress" ? t(e.progress) : i(e.answer);
			}, o.onerror = (e) => {
				e.preventDefault(), this.workersFail = !0, this.stopWorker(), a();
			}, o.postMessage(e);
		});
	}
	cancel() {
		this.rejectPending && (this.rejectPending(new R()), this.rejectPending = null, this.stopWorker());
	}
	destroy() {
		this.cancel(), this.stopWorker();
	}
	startWorker() {
		if (this.workersFail) return null;
		try {
			this.worker ??= this.createWorker();
		} catch {
			this.workersFail = !0;
		}
		return this.worker;
	}
	stopWorker() {
		this.worker?.terminate(), this.worker = null;
	}
}, ct = 12e3, lt = 26e3, ut = class {
	onStage;
	timers = [];
	constructor(e) {
		this.onStage = e;
	}
	restart() {
		this.stop(), this.timers = [setTimeout(() => this.onStage("drowsy"), ct), setTimeout(() => this.onStage("asleep"), lt)];
	}
	stop() {
		this.timers.forEach(clearTimeout), this.timers = [];
	}
}, z = {
	"3x3": {
		size: 3,
		run: 3
	},
	"4x4": {
		size: 4,
		run: 3
	},
	"5x5": {
		size: 5,
		run: 4
	},
	"7x7": {
		size: 7,
		run: 5
	}
}, B = {
	board: "3x3",
	level: "medium",
	starter: "you",
	pruning: !0,
	memory: !0,
	scores: !1
}, V = (e, t) => typeof t == "string" && Object.hasOwn(e, t), H = (e, t) => typeof e == "boolean" ? e : t;
function U(e) {
	let t = {};
	try {
		let n = JSON.parse(e ?? "{}");
		typeof n == "object" && n && (t = n);
	} catch {}
	return {
		board: V(z, t.board) ? t.board : B.board,
		level: V(N, t.level) ? t.level : B.level,
		starter: t.starter === "ai" ? "ai" : B.starter,
		pruning: H(t.pruning, B.pruning),
		memory: H(t.memory, B.memory),
		scores: H(t.scores, B.scores)
	};
}
function dt(e) {
	try {
		return U(localStorage.getItem(e));
	} catch {
		return B;
	}
}
function en(e, t) {
	try {
		localStorage.setItem(e, JSON.stringify(t));
	} catch {}
}
// src/ui/sound.ts
var tn = {
	you: [{
		hz: 520,
		at: 0,
		length: .09
	}],
	ai: [{
		hz: 350,
		at: 0,
		length: .11
	}],
	win: [
		{
			hz: 523,
			at: 0,
			length: .14
		},
		{
			hz: 659,
			at: .1,
			length: .14
		},
		{
			hz: 784,
			at: .2,
			length: .3
		}
	],
	lose: [{
		hz: 330,
		at: 0,
		length: .18
	}, {
		hz: 247,
		at: .15,
		length: .32
	}],
	draw: [{
		hz: 392,
		at: 0,
		length: .14
	}, {
		hz: 392,
		at: .16,
		length: .2
	}]
}, nn = .16, rn = 1e-4, an = class {
	on;
	context = null;
	tapped = !1;
	constructor(e) {
		this.on = e;
	}
	setOn(e) {
		this.on = e;
	}
	unlock() {
		this.tapped = !0;
	}
	setPaused(e) {
		e ? this.context?.suspend() : this.context?.resume();
	}
	play(e) {
		if (!this.on || !this.tapped) return;
		this.context ??= new AudioContext();
		let { context: t } = this;
		for (let { hz: n, at: r, length: i } of tn[e]) {
			let e = t.currentTime + r, a = t.createOscillator(), o = t.createGain();
			a.type = "triangle", a.frequency.setValueAtTime(n, e), o.gain.setValueAtTime(nn, e), o.gain.exponentialRampToValueAtTime(rn, e + i), a.connect(o).connect(t.destination), a.start(e), a.stop(e + i);
		}
	}
	destroy() {
		this.context?.close(), this.context = null;
	}
}, on = {
	easy: {
		body: "\n      <circle cx=\"50\" cy=\"53\" r=\"37\" fill=\"#c67f2a\"/><circle cx=\"50\" cy=\"49\" r=\"37\" fill=\"#f3b95c\"/>\n      <path d=\"M22 36a32 32 0 0 1 22-18\" fill=\"none\" stroke=\"#ffe0a3\" stroke-width=\"5\" stroke-linecap=\"round\"/>\n      <g fill=\"#8a4f1d\"><circle cx=\"64\" cy=\"22\" r=\"4\"/><circle cx=\"24\" cy=\"62\" r=\"4\"/><circle cx=\"77\" cy=\"64\" r=\"3.5\"/><circle cx=\"50\" cy=\"78\" r=\"3\"/></g>\n      <g fill=\"#f58d7a\" opacity=\".75\"><ellipse cx=\"27\" cy=\"54\" rx=\"6\" ry=\"4\"/><ellipse cx=\"73\" cy=\"54\" rx=\"6\" ry=\"4\"/></g>",
		calm: "\n      <g fill=\"#3b2412\"><circle cx=\"37\" cy=\"44\" r=\"5.5\"/><circle cx=\"63\" cy=\"42\" r=\"5.5\"/></g>\n      <g fill=\"#fff\"><circle cx=\"39\" cy=\"42\" r=\"2\"/><circle cx=\"65\" cy=\"40\" r=\"2\"/></g>\n      <path d=\"M41 59q9 9 18 0\" fill=\"none\" stroke=\"#3b2412\" stroke-width=\"4\" stroke-linecap=\"round\"/>",
		pleased: "\n      <path d=\"M31 45q6-8 12 0M57 45q6-8 12 0\" fill=\"none\" stroke=\"#3b2412\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n      <path d=\"M37 56h26a13 13 0 0 1-26 0z\" fill=\"#3b2412\"/><path d=\"M43 65a9 9 0 0 1 14 0 13 13 0 0 1-14 0z\" fill=\"#f4796b\"/>",
		upset: "\n      <g fill=\"#fff\"><circle cx=\"37\" cy=\"43\" r=\"8\"/><circle cx=\"63\" cy=\"43\" r=\"8\"/></g>\n      <g fill=\"#3b2412\"><circle cx=\"37\" cy=\"43\" r=\"3.5\"/><circle cx=\"63\" cy=\"43\" r=\"3.5\"/><ellipse cx=\"50\" cy=\"63\" rx=\"5\" ry=\"6.5\"/></g>",
		drowsy: "\n      <path d=\"M31 44h12M57 42h12\" stroke=\"#3b2412\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n      <path d=\"M33 47a4.5 4.5 0 0 0 8 0zM59 45a4.5 4.5 0 0 0 8 0z\" fill=\"#3b2412\"/><path d=\"M44 62h11\" stroke=\"#3b2412\" stroke-width=\"4\" stroke-linecap=\"round\"/>",
		asleep: "\n      <path d=\"M31 43q6 6 12 0M57 42q6 6 12 0\" fill=\"none\" stroke=\"#3b2412\" stroke-width=\"4\" stroke-linecap=\"round\"/><ellipse cx=\"50\" cy=\"62\" rx=\"4\" ry=\"3\" fill=\"#3b2412\"/>"
	},
	medium: {
		body: "\n      <path d=\"M22 44v10a13 13 0 0 0 13 13M79 36v14a13 13 0 0 1-13 13\" fill=\"none\" stroke=\"#2c8a45\" stroke-width=\"13\" stroke-linecap=\"round\"/>\n      <rect x=\"29\" y=\"14\" width=\"42\" height=\"80\" rx=\"21\" fill=\"#2c8a45\"/><rect x=\"29\" y=\"10\" width=\"42\" height=\"80\" rx=\"21\" fill=\"#46b85f\"/>\n      <path d=\"M38 24v10M62 76v8M38 74v10\" stroke=\"#8be09a\" stroke-width=\"3.5\" stroke-linecap=\"round\"/>\n      <path d=\"M29 30h42v9H29z\" fill=\"#e8455a\"/><path d=\"M71 32l11-5-3 8 5 6-13-3z\" fill=\"#c22f44\"/>\n      <circle cx=\"50\" cy=\"10\" r=\"6\" fill=\"#ff8fc0\"/><circle cx=\"50\" cy=\"10\" r=\"2.5\" fill=\"#ffe37a\"/>",
		calm: "\n      <g fill=\"#fff\"><circle cx=\"41\" cy=\"51\" r=\"6.5\"/><circle cx=\"59\" cy=\"51\" r=\"6.5\"/></g>\n      <g fill=\"#14351d\"><circle cx=\"42.5\" cy=\"51\" r=\"3\"/><circle cx=\"60.5\" cy=\"51\" r=\"3\"/></g>\n      <path d=\"M34 43l12 2M54 41l12-1M43 66q9 3 14-4\" fill=\"none\" stroke=\"#14351d\" stroke-width=\"3.5\" stroke-linecap=\"round\"/>",
		pleased: "\n      <path d=\"M33 47h34v6a8 8 0 0 1-15 2h-4a8 8 0 0 1-15-2z\" fill=\"#14351d\"/><path d=\"M37 50l5 0M56 50l5 0\" stroke=\"#9fd8ff\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>\n      <path d=\"M39 64h22a11 11 0 0 1-22 0z\" fill=\"#fff\" stroke=\"#14351d\" stroke-width=\"3\" stroke-linejoin=\"round\"/>",
		upset: "\n      <g fill=\"#fff\"><circle cx=\"41\" cy=\"51\" r=\"7.5\"/><circle cx=\"59\" cy=\"51\" r=\"7.5\"/></g>\n      <g fill=\"#14351d\"><circle cx=\"41\" cy=\"52\" r=\"2.5\"/><circle cx=\"59\" cy=\"52\" r=\"2.5\"/></g>\n      <path d=\"M41 69q4-5 9 0t9 0\" fill=\"none\" stroke=\"#14351d\" stroke-width=\"3.5\" stroke-linecap=\"round\"/>\n      <path d=\"M67 42q6 8 0 10-6-2 0-10z\" fill=\"#8fd6ff\"/>",
		drowsy: "\n      <g fill=\"#fff\"><circle cx=\"41\" cy=\"51\" r=\"6.5\"/><circle cx=\"59\" cy=\"51\" r=\"6.5\"/></g>\n      <g fill=\"#14351d\"><circle cx=\"41\" cy=\"53\" r=\"3\"/><circle cx=\"59\" cy=\"53\" r=\"3\"/></g>\n      <path d=\"M34 51a7 7 0 0 1 14 0zM52 51a7 7 0 0 1 14 0z\" fill=\"#2c8a45\"/><path d=\"M45 67h11\" stroke=\"#14351d\" stroke-width=\"3.5\" stroke-linecap=\"round\"/>",
		asleep: "\n      <path d=\"M35 51q6 5 12 0M53 51q6 5 12 0\" fill=\"none\" stroke=\"#14351d\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><ellipse cx=\"50\" cy=\"67\" rx=\"4\" ry=\"3\" fill=\"#14351d\"/>"
	},
	hard: {
		body: "\n      <path d=\"M18 14l20 14h24l20-14-4 34v20a28 28 0 0 1-56 0V48z\" fill=\"#4a3572\"/>\n      <path d=\"M18 10l20 14h24l20-14-4 34v20a28 28 0 0 1-56 0V44z\" fill=\"#765aa8\"/>\n      <path d=\"M34 74a16 16 0 0 1 32 0 20 20 0 0 1-32 0z\" fill=\"#cbb8ea\"/>\n      <path d=\"M42 76l4 4 4-4 4 4 4-4\" fill=\"none\" stroke=\"#765aa8\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n      <circle cx=\"35\" cy=\"45\" r=\"14\" fill=\"#fff6e0\"/><circle cx=\"65\" cy=\"45\" r=\"14\" fill=\"#fff6e0\"/>\n      <path d=\"M44 57l6-6 6 6-6 9z\" fill=\"#f2a93b\"/>",
		calm: "\n      <g fill=\"#241638\"><circle cx=\"35\" cy=\"47\" r=\"6\"/><circle cx=\"65\" cy=\"47\" r=\"6\"/></g>\n      <path d=\"M21 45a14 14 0 0 1 28 0zM51 45a14 14 0 0 1 28 0z\" fill=\"#5d4589\"/>",
		pleased: "\n      <g fill=\"#241638\"><circle cx=\"39\" cy=\"47\" r=\"5.5\"/><circle cx=\"69\" cy=\"47\" r=\"5.5\"/></g>\n      <path d=\"M21 46a14 14 0 0 1 28 0zM51 40a14 14 0 0 1 28 0z\" fill=\"#5d4589\"/>\n      <path d=\"M23 53a14 14 0 0 0 24 0zM53 53a14 14 0 0 0 24 0z\" fill=\"#5d4589\"/>\n      <path d=\"M52 27l26-8\" stroke=\"#4a3572\" stroke-width=\"5\" stroke-linecap=\"round\"/>\n      <circle cx=\"65\" cy=\"45\" r=\"15.5\" fill=\"none\" stroke=\"#f7c843\" stroke-width=\"3.5\"/><path d=\"M79 52q7 14 0 28\" fill=\"none\" stroke=\"#f7c843\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>\n      <path d=\"M57 38l5-5\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\"/>",
		upset: "\n      <g fill=\"#241638\"><circle cx=\"35\" cy=\"45\" r=\"8.5\"/><circle cx=\"65\" cy=\"45\" r=\"8.5\"/></g>\n      <g fill=\"#fff\"><circle cx=\"38\" cy=\"42\" r=\"2.5\"/><circle cx=\"68\" cy=\"42\" r=\"2.5\"/></g>\n      <path d=\"M22 28l16-3M78 28l-16-3\" stroke=\"#4a3572\" stroke-width=\"4\" stroke-linecap=\"round\"/>",
		drowsy: "\n      <g fill=\"#241638\"><circle cx=\"35\" cy=\"51\" r=\"5\"/><circle cx=\"65\" cy=\"51\" r=\"5\"/></g>\n      <path d=\"M20 50a15 15 0 0 1 30 0zM50 50a15 15 0 0 1 30 0z\" fill=\"#5d4589\"/>",
		asleep: "\n      <circle cx=\"35\" cy=\"45\" r=\"14.5\" fill=\"#5d4589\"/><circle cx=\"65\" cy=\"45\" r=\"14.5\" fill=\"#5d4589\"/>\n      <path d=\"M25 48q10 7 20 0M55 48q10 7 20 0\" fill=\"none\" stroke=\"#241638\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M44 57l6-6 6 6-6 9z\" fill=\"#f2a93b\"/>"
	},
	max: {
		body: "\n      <rect x=\"13\" y=\"30\" width=\"74\" height=\"62\" rx=\"16\" fill=\"#0c1226\"/><rect x=\"13\" y=\"26\" width=\"74\" height=\"62\" rx=\"16\" fill=\"#2a3560\"/>\n      <rect x=\"21\" y=\"34\" width=\"58\" height=\"46\" rx=\"10\" fill=\"#0c1226\"/>\n      <path d=\"M31 27l-4-19 13 9 10-13 10 13 13-9-4 19z\" fill=\"#f7c843\"/><path d=\"M31 27l-1-5h40l-1 5z\" fill=\"#d79a1c\"/>\n      <circle cx=\"50\" cy=\"16\" r=\"3\" fill=\"#ff5d73\"/>",
		calm: "\n      <path d=\"M31 52h12M57 52h12M40 68h20\" stroke=\"#5ff0e4\" stroke-width=\"5\" stroke-linecap=\"round\"/>",
		pleased: "\n      <path d=\"M29 43l15 8M71 43l-15 8\" stroke=\"#5ff0e4\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <path d=\"M32 58h36q-2 17-18 17T32 58z\" fill=\"#5ff0e4\"/><path d=\"M34 65h32M44 59v14M56 59v14\" stroke=\"#0c1226\" stroke-width=\"2.5\"/>",
		upset: "\n      <g fill=\"none\" stroke=\"#ff7d8c\" stroke-width=\"4.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"37\" cy=\"50\" r=\"5\"/><circle cx=\"63\" cy=\"50\" r=\"5\"/><path d=\"M36 69l6-5 5 6 6-6 5 6 6-5\"/></g>",
		drowsy: "\n      <path d=\"M32 54h10M58 54h10M43 68h14\" stroke=\"#2f9c97\" stroke-width=\"4\" stroke-linecap=\"round\"/>",
		asleep: "\n      <path d=\"M30 53q6 4 12 0M58 53q6 4 12 0M46 68h8\" fill=\"none\" stroke=\"#2b6f78\" stroke-width=\"4\" stroke-linecap=\"round\"/>"
	}
}, sn = [
	"calm",
	"pleased",
	"upset",
	"drowsy",
	"asleep"
];
function W(e) {
	let { body: t, ...n } = on[e];
	return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true">${t}${sn.map((e) => `<g class="${e}">${n[e]}</g>`).join("")}</svg>`;
}
// src/ui/words.ts
var cn = {
	easy: "Easy",
	medium: "Medium",
	hard: "Hard",
	max: "Max"
}, ln = {
	easy: "looks 1 move ahead and slips about 1 move in 3.",
	medium: "looks 2 moves ahead and slips about 1 move in 8.",
	hard: "looks 4 moves ahead.",
	max: "looks as far ahead as it can in 3 seconds."
}, un = new Intl.NumberFormat("en-US", {
	notation: "compact",
	maximumSignificantDigits: 2
}), G = (e) => `${un.format(e)} board${e === 1 ? "" : "s"}`;
function K({ board: e, level: t }) {
	return e === "3x3" && (t === "hard" || t === "max");
}
function dn(e) {
	let t = `${T[e.level].name} ${ln[e.level]}`;
	return K(e) ? `${t} It can't lose on 3×3, so the best you can do is a draw.` : e.board === "4x4" ? `${t} On 4×4, whoever starts can force a win.` : t;
}
function er({ settings: e, game: t, outcome: n, thought: r, progress: i, hint: a, hinting: o }) {
	return n.kind === "draw" ? {
		headline: "It's a draw",
		detail: "nobody gets a line"
	} : n.kind === "won" ? n.by === "you" ? {
		headline: "You won",
		detail: "in a row, fair and square"
	} : {
		headline: "You lost",
		detail: "Undo goes back a move"
	} : n.turn === "ai" ? {
		headline: "Thinking…",
		detail: i ? `${i.depth} ahead, ${G(i.positions)}` : ""
	} : o ? {
		headline: "Finding you a move…",
		detail: ""
	} : a ? {
		headline: `Try ${q(a.cell, t.rules.size)}`,
		detail: nr(a)
	} : {
		headline: "Your move",
		detail: r ? tr(r) : `${z[e.board].run} in a row wins`
	};
}
function tr({ slipped: e, last: t, positions: n }) {
	if (e) return "that was a slip";
	let { score: r } = y(t.scores);
	return l(r) ? r > 0 ? "it has a forced win" : "you have a forced win" : t.complete ? "heading for a draw" : `it checked ${G(n)}`;
}
function nr({ last: e }) {
	let { score: t } = y(e.scores);
	return l(t) ? t > 0 ? "forces a win" : "holds out longest" : e.complete ? "holds the draw" : `best ${e.depth} ahead`;
}
function rr(e, t) {
	let { endings: n } = T[e.level];
	return t.kind === "won" ? t.by === "ai" ? n.lost : n.won : K(e) && n.drawSure || n.draw;
}
function q(e, t) {
	return `row ${Math.floor(e / t) + 1}, column ${e % t + 1}`;
}
function ir(e, t, n) {
	return l(e) ? `${e > 0 ? "W" : "L"}${Math.ceil((u(e) - t) / 2)}` : n ? "=" : e > 0 ? `+${e}` : e < 0 ? `−${-e}` : "0";
}
function ar({ pruning: e, memory: t }) {
	return e && t ? "Both" : e ? "Skipping hopeless moves" : t ? "Remembering positions" : "Plain minimax";
}
function or({ agree: e, complete: t, depth: n }) {
	let r = t ? "All four searched to the end of every game" : `All four looked ${n} ${n === 1 ? "move" : "moves"} ahead`;
	return e ? `${r} and gave every square the same score.` : `${r}, but their scores differ. That is a bug.`;
}
// src/ui/template.ts
var J = (e, t, n) => `
  <fieldset class="segments">
    <legend class="spoken">${t}</legend>
    ${n.map(([t, n, r = ""]) => `<label><input type="radio" name="${e}" value="${t}"><span>${r}${n}</span></label>`).join("")}
  </fieldset>`, Y = (e, t, n) => `
  <label class="toggle">
    <span><b>${t}</b><small>${n}</small></span>
    <input type="checkbox" role="switch" name="${e}">
  </label>`, X = (e, t, n) => `
  <button type="button" class="action" data-action="${e}">
    <svg viewBox="0 0 24 24" aria-hidden="true">${n}</svg>${t}
  </button>`, sr = Object.keys(z), cr = Object.keys(N), lr = [["you", "You start"], ["ai", "AI starts"]], ur = {
	x: "<svg viewBox=\"0 0 100 100\" aria-hidden=\"true\"><path class=\"edge\" d=\"M26 31 74 79M74 31 26 79\"/><path class=\"face\" d=\"M26 25 74 73M74 25 26 73\"/><path class=\"shine\" d=\"M25 21 35 31M74 21 64 31\"/></svg>",
	o: "<svg viewBox=\"0 0 100 100\" aria-hidden=\"true\"><circle class=\"edge\" cx=\"50\" cy=\"55\" r=\"27\"/><circle class=\"face\" cx=\"50\" cy=\"49\" r=\"27\"/><path class=\"shine\" d=\"M27 40A25 25 0 0 1 44 24\"/></svg>"
}, dr = `
<div class="game">
<div class="layout">
  <div class="setup">
    ${J("board", "Board", sr.map((e) => [e, e.replace("x", "×")]))}
    ${J("level", "Level", cr.map((e) => [
	e,
	cn[e],
	W(e)
]))}
  </div>

  <section class="opponent" aria-label="Your opponent">
    <div class="portrait"><span class="faces" data-part="portrait"></span><b data-part="name"></b><i class="snore" aria-hidden="true">z</i></div>
    <div class="chat" role="log" data-part="chat"><p class="typing" aria-hidden="true"><i></i><i></i><i></i></p></div>
    <p class="status" role="status"><strong data-part="headline"></strong> <span data-part="detail"></span></p>
  </section>

  <div class="tray">
    <div class="board" role="group" aria-label="Board"></div>
    <svg class="strike" aria-hidden="true"><line pathLength="1"/></svg>
    <div class="ending" data-part="ending" hidden>
      <span class="faces pose" data-part="pose"></span>
      <strong data-part="ending-title"></strong>
      <div>
        <button type="button" class="action" data-action="new">Rematch</button>
        <button type="button" class="action quiet" data-action="look">See the board</button>
      </div>
    </div>
  </div>

  <div class="actions">
    ${X("new", "New game", "<path d=\"M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5\"/>")}
    ${X("undo", "Undo", "<path d=\"M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9\"/>")}
    ${X("hint", "Hint", "<path d=\"M9.5 21h5M9 17.5c0-2-3-3.4-3-7a6 6 0 0 1 12 0c0 3.6-3 5-3 7z\"/>")}
  </div>

  <div class="more">
    ${J("starter", "Who starts", lr)}
    <dl class="tally">
      <div class="you"><dt>You</dt><dd data-part="wins"></dd></div>
      <div><dt>Draws</dt><dd data-part="draws"></dd></div>
      <div class="ai"><dt>AI</dt><dd data-part="losses"></dd></div>
    </dl>
  </div>

  <section class="mind" aria-labelledby="mind-title">
    <h2 id="mind-title">How it thinks</h2>
    <p data-part="about"></p>
    ${Y("scores", "Show scores", "What the AI thought of each square on its last move")}
    <p class="legend" data-part="legend">
      <span class="good-ai">Blue</span> squares suited the AI. <span class="good-you">Orange</span> suited you.
      W2 means it wins in 2 moves, L1 means you win in 1, and = is a certain draw. Other numbers are estimates.
    </p>
    ${Y("pruning", "Skip hopeless moves", "Alpha-beta pruning")}
    ${Y("memory", "Remember positions", "Transposition table")}
    <div class="compare">
      <p>Both switches save work without changing the answer. See for yourself on this game.</p>
      <button type="button" class="action wide" data-action="compare">Compare all four ways</button>
      <ol data-part="contenders"></ol>
      <p data-part="verdict" role="status"></p>
    </div>
  </section>
</div>
</div>`, ei = 60, ti = .6, ni = ["X", "O"], ri = {
	ArrowUp: [-1, 0],
	ArrowDown: [1, 0],
	ArrowLeft: [0, -1],
	ArrowRight: [0, 1]
}, Z = class {
	root;
	handlers;
	game;
	board;
	cells = [];
	constructor(e, t) {
		this.root = e, this.handlers = t;
		let n = document.createElement("template");
		n.innerHTML = dr, e.append(n.content), this.game = this.find(".game"), this.board = this.find(".board"), this.game.addEventListener("click", this.onClick), this.game.addEventListener("change", this.onChange), this.board.addEventListener("keydown", this.onKey);
	}
	setPaused(e) {
		this.game.classList.toggle("paused", e);
	}
	setReducedMotion(e) {
		this.game.classList.toggle("still", e);
	}
	render(e) {
		let { settings: t, game: n, outcome: r, tally: i } = e, a = er(e);
		this.setText("headline", a.headline), this.setText("detail", a.detail), this.setText("wins", String(i.wins)), this.setText("draws", String(i.draws)), this.setText("losses", String(i.losses)), this.setText("about", dn(t)), this.renderSettings(t), this.renderOpponent(e), this.renderBoard(e), this.renderStrike(n, r), this.renderComparison(e);
		let o = r.kind === "playing" && r.turn === "you";
		this.enable("undo", n.moves.some((e, t) => x(n, t % 2) === "you")), this.enable("hint", o && !e.hinting), this.enable("compare", !e.comparing && (r.kind !== "playing" || r.turn !== "ai")), this.game.dataset.state = r.kind === "won" ? `${r.by}-won` : r.kind, this.game.dataset.turn = r.kind === "playing" ? r.turn : "";
	}
	renderSettings(e) {
		for (let t of this.root.querySelectorAll("input")) {
			let n = e[t.name];
			t.checked = t.type === "radio" ? n === t.value : n === !0;
		}
		this.part("legend").hidden = !e.scores;
	}
	renderOpponent({ settings: e, outcome: t, chat: n, mood: r, ending: i }) {
		let { level: a } = e;
		this.game.dataset.level !== a && (this.game.dataset.level = a, this.part("portrait").innerHTML = W(a), this.part("pose").innerHTML = W(a), this.setText("name", T[a].name)), this.part("portrait").dataset.mood = r, this.part("ending").hidden = !i, i && (this.setText("ending-title", rr(e, t)), this.part("pose").dataset.mood = t.kind === "won" && t.by === "ai" ? "pleased" : r), this.renderChat(n);
	}
	renderChat({ lines: e, typing: t }) {
		let n = this.part("chat"), r = this.find(".typing"), i = new Set(e.map(({ id: e }) => String(e))), a = /* @__PURE__ */ new Set();
		for (let e of n.querySelectorAll("[data-line]")) i.has(e.dataset.line) ? a.add(e.dataset.line) : e.remove();
		let o = e.filter(({ id: e }) => !a.has(String(e)));
		for (let { id: e, text: t } of o) {
			let n = document.createElement("p");
			n.dataset.line = String(e), n.textContent = t, r.before(n);
		}
		(o.length > 0 || r.classList.contains("shown") !== t) && (r.classList.toggle("shown", t), n.scrollTop = n.scrollHeight);
	}
	renderBoard({ settings: e, game: t, outcome: n, thought: r, thoughtStones: i, hint: a }) {
		let { rules: o, moves: s } = t;
		this.cells.length !== o.size ** 2 && this.buildCells(o.size);
		let l = new c(o, s), u = n.kind === "won" ? n.line : [], d = new Map(e.scores && r ? r.last.scores.map(({ cell: e, score: t }) => [e, t]) : []), f = n.kind === "playing" && n.turn === "you";
		this.cells.forEach((e, n) => {
			let c = l.cells[n], p = c === 0 || c === 1 ? x(t, c) : "", m = p && `${p}-${c}`;
			e.dataset.drawn !== m && (e.dataset.drawn = m, e.dataset.side = p, e.innerHTML = p ? ur[c === 0 ? "x" : "o"] : "");
			let h = p ? void 0 : d.get(n), g = h === void 0 || !r ? "" : ir(h, i, r.last.complete);
			p || (e.textContent = g), e.style.setProperty("--tint", String(ii(h))), e.dataset.suits = h === void 0 || h === 0 ? "" : h > 0 ? "ai" : "you", e.classList.toggle("last", n === s.at(-1)), e.classList.toggle("winning", u.includes(n)), e.classList.toggle("hinted", a?.cell === n), e.setAttribute("aria-disabled", String(!f || p !== "")), e.setAttribute("aria-label", ai(n, o.size, p && ni[c], g));
		});
	}
	buildCells(e) {
		this.game.style.setProperty("--size", String(e)), this.cells = Array.from({ length: e * e }, (e, t) => {
			let n = document.createElement("button");
			return n.type = "button", n.className = "cell", n.dataset.cell = String(t), n.tabIndex = t === 0 ? 0 : -1, n;
		}), this.board.replaceChildren(...this.cells);
	}
	renderStrike({ rules: e }, t) {
		let n = this.find(".strike");
		if (n.classList.toggle("shown", t.kind === "won"), t.kind !== "won") return;
		n.setAttribute("viewBox", `0 0 ${e.size} ${e.size}`);
		let r = (t) => [t % e.size + .5, Math.floor(t / e.size) + .5], [i, a] = r(t.line[0]), [o, s] = r(t.line[t.line.length - 1]), c = n.querySelector("line");
		Object.entries({
			x1: i,
			y1: a,
			x2: o,
			y2: s
		}).forEach(([e, t]) => c.setAttribute(e, String(t)));
	}
	renderComparison({ comparison: e, comparing: t }) {
		this.setText("verdict", t ? "Searching four ways…" : e ? or(e) : "");
		let n = Math.max(...(e?.contenders ?? []).map(({ positions: e }) => e));
		this.part("contenders").replaceChildren(...(e?.contenders ?? []).map(({ options: e, positions: t }) => {
			let r = document.createElement("li"), i = document.createElement("span"), a = document.createElement("b"), o = document.createElement("i");
			return i.textContent = ar(e), a.textContent = t.toLocaleString("en-US"), o.style.setProperty("--share", String(t / n)), r.append(i, a, o), r;
		}));
	}
	onClick = (e) => {
		let t = e.target.closest("button");
		t && t.getAttribute("aria-disabled") !== "true" && (t.dataset.cell === void 0 ? t.dataset.action && this.handlers.act(t.dataset.action) : this.handlers.play(Number(t.dataset.cell)));
	};
	onChange = (e) => {
		let t = e.target;
		this.handlers.change(t.name, t.type === "radio" ? t.value : t.checked);
	};
	onKey = (e) => {
		let t = ri[e.key], n = this.cells.indexOf(e.target);
		if (!t || n < 0) return;
		e.preventDefault();
		let r = Math.sqrt(this.cells.length), i = Math.floor(n / r) + t[0], a = n % r + t[1];
		if (i < 0 || i >= r || a < 0 || a >= r) return;
		this.cells[n].tabIndex = -1;
		let o = this.cells[i * r + a];
		o.tabIndex = 0, o.focus();
	};
	enable(e, t) {
		this.find(`[data-action="${e}"]`).setAttribute("aria-disabled", String(!t));
	}
	setText(e, t) {
		let n = this.part(e);
		n.textContent !== t && (n.textContent = t);
	}
	part(e) {
		return this.find(`[data-part="${e}"]`);
	}
	find(e) {
		let t = this.root.querySelector(e);
		if (!t) throw Error(`Missing from the template: ${e}`);
		return t;
	}
};
function ii(e) {
	return e === void 0 ? 0 : l(e) ? 1 : ti * Math.min(1, Math.abs(e) / ei);
}
function ai(e, t, n, r) {
	let i = q(e, t), a = n || "empty";
	return `${i[0].toUpperCase()}${i.slice(1)}, ${a}${r && `, AI score ${r}`}`;
}
// src/ui/app.ts
var oi = 450, si = 2 ** 31, ci = 1100, li = .4, ui = 3;
function Q(e, t, n) {
	return t.kind === "playing" ? e : t.kind === "draw" ? {
		...e,
		draws: e.draws + n
	} : t.by === "you" ? {
		...e,
		wins: e.wins + n
	} : {
		...e,
		losses: e.losses + n
	};
}
var $ = {
	thought: null,
	thoughtStones: 0,
	progress: null,
	hint: null,
	hinting: !1,
	comparison: null,
	comparing: !1,
	mood: "calm",
	ending: !1
}, di = class {
	options;
	now;
	paused = !1;
	busy = null;
	timer;
	engine;
	view;
	sound;
	random;
	jokes;
	banter;
	conversation;
	patience;
	endingTimer;
	gamesMet = 0;
	lossesToThem = 0;
	called = !1;
	undosInARow = 0;
	constructor(e) {
		this.options = e, this.engine = new st(e.createWorker), this.sound = new an(e.sound), this.random = P(e.seed), this.jokes = P(e.seed + 1), this.banter = new le(this.jokes), this.conversation = new tt((e) => this.update({ chat: e })), this.patience = new ut((e) => this.losePatience(e)), this.view = new Z(e.root, {
			play: (e) => this.playYours(e),
			act: (e) => this.act(e),
			change: (e, t) => this.change(e, t)
		}), this.view.setReducedMotion(e.reducedMotion);
		let t = dt(e.storageKey), n = b(z[t.board], t.starter);
		this.now = {
			...$,
			settings: t,
			game: n,
			outcome: S(n),
			tally: {
				wins: 0,
				draws: 0,
				losses: 0
			},
			chat: M
		}, this.greet(), this.update({});
	}
	setPaused(e) {
		this.paused = e, this.view.setPaused(e), this.sound.setPaused(e), this.conversation.setPaused(e), e && (this.stop(), this.endingTimer && this.showEnding()), this.update({}), e || this.awaitYou();
	}
	setSound(e) {
		this.sound.setOn(e);
	}
	destroy() {
		this.paused = !0, this.stop(), this.dropEnding(), this.conversation.destroy(), this.engine.destroy(), this.sound.destroy();
	}
	update(e) {
		this.now = {
			...this.now,
			...e
		}, this.view.render(this.now);
		let { outcome: t } = this.now;
		t.kind === "playing" && t.turn === "ai" && !this.busy && !this.paused && this.playAi();
	}
	stop() {
		clearTimeout(this.timer), this.patience.stop(), this.engine.cancel(), this.busy = null, this.now = {
			...this.now,
			progress: null,
			hinting: !1,
			comparing: !1
		};
	}
	start(e) {
		this.stop(), this.dropEnding(), this.called = !1, this.undosInARow = 0, this.show(b(z[e.board], e.starter), {
			...$,
			settings: e
		}), this.greet();
	}
	greet() {
		this.gamesMet++, this.gamesMet > 1 ? this.remark({ cue: "saga" }) : this.remark({ cue: K(this.now.settings) ? "greetSure" : "greet" }), this.awaitYou();
	}
	remark(e, t = null, n = 0) {
		this.speak([e], t, n);
	}
	speak(e, t, n) {
		let { settings: r, game: i } = this.now;
		this.update({ mood: re(e[e.length - 1].cue) }), this.conversation.say(e.flatMap(({ cue: e, square: a }) => {
			let o = a === void 0 ? void 0 : q(a, i.rules.size);
			return this.banter.say(r.level, e, {
				thought: t,
				stones: n,
				losses: this.lossesToThem,
				where: o
			});
		}));
	}
	awaitYou() {
		let { outcome: e, mood: t } = this.now;
		!this.paused && t !== "asleep" && e.kind === "playing" && e.turn === "you" && this.patience.restart();
	}
	losePatience(e) {
		if (e === "drowsy") return this.remark({ cue: "waiting" });
		this.conversation.hush(), this.update({ mood: "asleep" });
	}
	show(e, t) {
		this.update({
			...t,
			game: e,
			outcome: S(e)
		});
	}
	playYours(e) {
		this.sound.unlock();
		let { game: t, outcome: n } = this.now;
		if (n.kind !== "playing" || n.turn !== "you") return;
		let r = C(t, e);
		r !== t && (this.stop(), this.undosInARow = 0, this.now.mood === "asleep" ? this.remark({ cue: "wake" }) : this.update({ mood: "calm" }), this.land(r, { hint: null }));
	}
	land(e, t) {
		let n = this.now.outcome.kind === "playing" ? this.now.outcome.turn : "you", r = S(e);
		r.kind === "playing" ? this.sound.play(n) : r.kind === "draw" ? this.sound.play("draw") : this.sound.play(r.by === "you" ? "win" : "lose"), r.kind === "won" && r.by === "ai" && this.lossesToThem++, this.show(e, {
			...t,
			tally: Q(this.now.tally, r, 1)
		}), r.kind !== "playing" && this.finish(e);
	}
	finish(e) {
		let { settings: t, thought: n, thoughtStones: r } = this.now;
		this.speak(oe(e, this.lossesToThem, K(t)), n, r), this.endingTimer = setTimeout(() => this.showEnding(), ci);
	}
	showEnding() {
		this.dropEnding(), this.update({ ending: !0 });
	}
	dropEnding() {
		clearTimeout(this.endingTimer), this.endingTimer = void 0;
	}
	commentOnMove(e, t) {
		let n = e.moves.length, r = se(e, t, this.called);
		A(t, n) > 0 && (this.called = !0), (r.cue !== "chatter" || !this.conversation.busy && this.jokes() < li) && this.remark(r, t, n), this.awaitYou();
	}
	async playAi() {
		let { game: e, settings: t } = this.now, { level: n, pruning: r, memory: i } = t;
		this.busy = "move";
		try {
			let [t] = await Promise.all([this.engine.ask({
				kind: "move",
				...e,
				level: n,
				options: {
					pruning: r,
					memory: i
				},
				seed: this.nextSeed()
			}, (e) => this.update({ progress: e })), this.wait(oi)]);
			this.busy = null, this.land(C(e, t.cell), {
				thought: t,
				thoughtStones: e.moves.length,
				progress: null,
				comparison: null
			}), this.now.outcome.kind === "playing" && this.commentOnMove(e, t);
		} catch (e) {
			if (!(e instanceof R)) throw e;
		}
	}
	async askHint() {
		this.stop(), this.busy = "hint", this.update({
			hinting: !0,
			hint: null
		});
		try {
			let e = await this.engine.ask({
				kind: "hint",
				...this.now.game,
				seed: this.nextSeed()
			});
			this.busy = null, this.update({
				hint: e,
				hinting: !1
			}), this.remark({ cue: "hint" }), this.awaitYou();
		} catch (e) {
			if (!(e instanceof R)) throw e;
		}
	}
	async compare() {
		if (this.busy === "move") return;
		this.stop(), this.busy = "compare", this.update({
			comparing: !0,
			comparison: null
		});
		let { game: e } = this.now;
		try {
			let t = await this.engine.ask({
				kind: "compare",
				rules: e.rules,
				moves: te(e) ?? []
			});
			this.busy = null, this.update({
				comparison: t,
				comparing: !1
			}), this.awaitYou();
		} catch (e) {
			if (!(e instanceof R)) throw e;
		}
	}
	act(e) {
		switch (this.sound.unlock(), e) {
			case "new": return this.start(this.now.settings);
			case "undo": return this.undo();
			case "hint":
				this.askHint();
				return;
			case "compare":
				this.compare();
				return;
			case "look": return this.update({ ending: !1 });
		}
	}
	undo() {
		this.stop(), this.dropEnding();
		let { game: e, tally: t, outcome: n, mood: r } = this.now;
		n.kind === "won" && n.by === "ai" && this.lossesToThem--, this.called = !1, this.undosInARow++, this.show(ee(e), {
			...$,
			mood: r,
			tally: Q(t, n, -1)
		}), this.undosInARow >= ui ? this.losePatience("asleep") : (this.remark({ cue: "undo" }), this.awaitYou());
	}
	change(e, t) {
		this.sound.unlock();
		let n = this.now.settings, r = U(JSON.stringify({
			...n,
			[e]: t
		}));
		en(this.options.storageKey, r), r.level === n.level ? r.board !== n.board || r.starter !== n.starter ? this.start(r) : this.update({ settings: r }) : this.meet(r);
	}
	meet(e) {
		if (this.gamesMet = 0, this.lossesToThem = 0, this.called = !1, this.conversation.clear(), this.now.outcome.kind !== "playing") return this.start(e);
		this.update({
			settings: e,
			mood: "calm"
		}), this.greet();
	}
	wait(e) {
		return new Promise((t) => {
			this.timer = setTimeout(t, e);
		});
	}
	nextSeed() {
		return Math.floor(this.random() * si);
	}
}, ea = ":host{display:block}.game{--bg:var(--arcade-bg,#cdeafd);--panel:var(--arcade-panel,#fff);--ink:var(--arcade-ink,#17294a);--accent:var(--arcade-accent,#1f66d6);--radius:var(--arcade-radius,20px);--soft:color-mix(in srgb, var(--ink) 72%, var(--panel));--line:color-mix(in srgb, var(--ink) 14%, var(--panel));--well:color-mix(in srgb, var(--accent) 11%, var(--panel));--you:#ff7d33;--you-edge:#cf5210;--you-ink:#a63c05;--ai:#3b8bf5;--ai-edge:#1c5cb8;--ai-ink:#1a55ad;--tap:44px;--gap:6px;--side:6px;--talk:84px;--around:256px;box-sizing:border-box;overscroll-behavior:contain;background:var(--bg);height:100%;color:var(--ink);font:500 16px/1.4 var(--arcade-font,ui-rounded, \"SF Pro Rounded\", \"Nunito\", system-ui, sans-serif);-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;overflow:hidden auto;container-type:size}*,:before,:after{box-sizing:inherit}.layout{grid-template-columns:min(100% - 2 * var(--side), 480px);justify-content:center;gap:var(--gap);padding:var(--gap) 0 20px;display:grid}.layout>*{min-width:0}button,input{font:inherit;color:inherit}button{cursor:pointer;touch-action:manipulation;border:0}:focus-visible{outline:3px solid var(--ink);outline-offset:2px}[hidden]{display:none!important}.spoken{clip-path:inset(50%);width:1px;height:1px;position:absolute;overflow:hidden}.setup{gap:6px;display:grid}.segments{border-radius:calc(var(--radius) * .7);background:color-mix(in srgb, var(--panel) 62%, transparent);border:0;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;min-width:0;margin:0;padding:0;display:grid;position:relative}.segments label{display:grid;position:relative}.segments input{opacity:0;cursor:pointer;margin:0;position:absolute;inset:0}.segments span{min-height:var(--tap);border-radius:calc(var(--radius) * .7);white-space:nowrap;place-items:center;font-weight:650;display:grid}.segments input:checked+span{background:var(--panel);color:var(--accent);box-shadow:0 2px 0 var(--line), 0 0 0 1px var(--line)}.segments input:focus-visible+span{outline:3px solid var(--ink);outline-offset:-3px}.segments .face{display:none}.opponent{height:var(--talk);border-radius:calc(var(--radius) * .8);background:var(--panel);grid-template:\"portrait chat\"minmax(0,1fr)\"portrait status\"18px/56px minmax(0,1fr);gap:0 10px;padding:5px 10px 5px 8px;display:grid}.portrait{text-align:center;grid-area:portrait;align-self:center;position:relative}.portrait b{font-size:13px;font-weight:700;line-height:16px;display:block}.faces,.faces .face{width:100%;display:block}.portrait .face{width:52px;margin:0 auto}:where(.face>g[class]){display:none}.segments .face .calm,[data-mood=calm] .calm,[data-mood=pleased] .pleased,[data-mood=upset] .upset,[data-mood=drowsy] .drowsy,[data-mood=asleep] .asleep{display:inline}[data-mood=asleep] .face{animation:3.2s ease-in-out infinite breathe}.snore{font-size:17px;font-weight:800;line-height:1;display:none;position:absolute;top:-2px;right:-4px}[data-mood=asleep]~.snore{animation:2.4s ease-out infinite snore;display:block}.chat{overscroll-behavior:contain;scrollbar-width:none;flex-direction:column;grid-area:chat;align-items:flex-start;gap:5px;min-height:0;display:flex;overflow:hidden auto}.chat:before{content:\"\";margin-top:auto}.chat p{background:var(--well);overflow-wrap:break-word;border-radius:4px 13px 13px;flex:none;max-width:100%;margin:0;padding:2px 10px;font-size:13.5px;line-height:1.22;animation:.22s ease-out say}.chat .typing{gap:4px;padding:7px 11px;display:none}.chat .typing.shown{display:flex}.typing i{background:var(--soft);border-radius:50%;width:6px;height:6px;animation:.9s ease-in-out infinite tap}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}.status{color:var(--soft);text-overflow:ellipsis;white-space:nowrap;grid-area:status;margin:0;font-size:13px;line-height:18px;overflow:hidden}.status strong{color:var(--ink);font-size:14px;font-weight:750}.tray{--board:max(calc(var(--size) * var(--tap)), min(100cqw - 2 * var(--side), 480px, 100cqh - var(--around)));width:var(--board);border-radius:var(--radius);background:var(--panel);box-shadow:0 6px 0 color-mix(in srgb, var(--ink) 22%, var(--panel)), 0 16px 26px -8px color-mix(in srgb, var(--ink) 45%, transparent);justify-self:center;margin-bottom:6px;position:relative}.board{grid-template-columns:repeat(var(--size), minmax(0, 1fr));display:grid}.cell{--cell:calc(var(--board) / var(--size));isolation:isolate;aspect-ratio:1;min-width:0;font-size:clamp(13px, calc(var(--cell) * .24), 24px);background:0 0;place-items:center;padding:0;font-weight:700;display:grid;position:relative}.cell:before{content:\"\";inset:calc(var(--cell) * .055);z-index:-1;border-radius:calc(var(--cell) * .17);background:color-mix(in srgb, var(--suit,var(--well)) calc(var(--tint,0) * 55%), var(--well));box-shadow:inset 0 2px 3px color-mix(in srgb, var(--ink) 12%, transparent);transition:background-color .15s;position:absolute}.cell[data-suits=ai]{--suit:var(--ai)}.cell[data-suits=you]{--suit:var(--you)}.cell[aria-disabled=true]{cursor:default}@media (hover:hover){.cell[aria-disabled=false]:hover:before{background:color-mix(in srgb, var(--you) 24%, var(--panel))}}.cell:focus-visible{z-index:1;outline:none}.cell:focus-visible:before{outline:3px solid var(--ink)}.cell.last:before{background:color-mix(in srgb, var(--accent) 24%, var(--panel))}.cell.hinted:before{background:color-mix(in srgb, var(--you) 30%, var(--panel));outline:3px dashed var(--you-edge);outline-offset:-3px}.cell svg{width:88%;animation:.32s cubic-bezier(.3,1.5,.5,1) land}.cell svg *{fill:none;stroke-linecap:round;stroke-width:17px}.cell[data-side=you] .face{stroke:var(--you)}.cell[data-side=you] .edge{stroke:var(--you-edge)}.cell[data-side=ai] .face{stroke:var(--ai)}.cell[data-side=ai] .edge{stroke:var(--ai-edge)}.cell svg .shine{stroke:#fff;stroke-width:4px;opacity:.6}.cell.winning svg{animation:.5s ease-in-out .25s 2 cheer}.strike{pointer-events:none;visibility:hidden;width:100%;height:100%;position:absolute;inset:0}.strike line{stroke:var(--ink);stroke-width:.07px;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1px;opacity:.8}.strike.shown{visibility:visible}.strike.shown line{stroke-dashoffset:0;transition:stroke-dashoffset .35s ease-out .15s}.ending{border-radius:var(--radius);background:color-mix(in srgb, var(--panel) 94%, transparent);text-align:center;flex-direction:column;justify-content:center;align-items:center;gap:3cqh;padding:8px;animation:.25s ease-out say;display:flex;position:absolute;inset:0;container-type:size}.ending>strong{font-size:clamp(21px,8.5cqw,36px);font-weight:800;line-height:1.1}.ending>div{gap:8px;display:flex}.ending .action{min-height:var(--tap);padding:0 clamp(8px,4cqw,18px);font-size:clamp(13px,5cqw,16px)}.pose{flex:none;width:min(44cqh,46cqw)}[data-level=easy] .pose[data-mood=pleased] .face{animation:.5s ease-in-out infinite alternate hop}[data-level=medium] .pose[data-mood=pleased] .face{animation:.7s ease-in-out infinite alternate flex}[data-level=hard] .pose[data-mood=pleased] .face{transform-origin:50% 90%;animation:2.6s ease-in-out infinite bow}[data-level=max] .pose[data-mood=pleased] .face{animation:2.2s ease-in-out infinite loom}.pose[data-mood=upset] .face{animation:.16s linear infinite alternate meltdown}.actions{grid-template-columns:minmax(0,1.4fr) repeat(2,minmax(0,1fr));gap:8px;display:grid}.action{border-radius:calc(var(--radius) * .7);background:var(--panel);min-height:48px;box-shadow:0 3px 0 color-mix(in srgb, var(--ink) 20%, var(--panel));white-space:nowrap;justify-content:center;align-items:center;gap:6px;padding:0 6px;font-weight:650;display:flex}.action:active{box-shadow:0 1px 0 color-mix(in srgb, var(--ink) 20%, var(--panel));transform:translateY(2px)}.action[aria-disabled=true]{color:color-mix(in srgb, var(--ink) 58%, var(--panel));cursor:default;transform:none}.action svg{fill:none;stroke:currentColor;stroke-width:2.2px;stroke-linecap:round;stroke-linejoin:round;flex:none;width:20px}.game:is([data-state=you-won],[data-state=ai-won],[data-state=draw]) .actions [data-action=new],.ending [data-action=new],.action.wide{background:var(--accent);color:#fff;box-shadow:0 3px 0 color-mix(in srgb, var(--accent) 65%, #000)}.action.wide{width:100%}.action.wide[aria-disabled=true]{background:color-mix(in srgb, var(--accent) 80%, var(--ink));color:#fff}.more{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:8px;display:grid}.tally{border-radius:calc(var(--radius) * .7);background:var(--panel);text-align:center;grid-template-columns:repeat(3,minmax(0,1fr));margin:0;display:grid}.tally dt{font-size:13px;line-height:1.3}.tally dd{font-variant-numeric:tabular-nums;margin:0;font-size:20px;font-weight:750;line-height:1.2}.tally .you{color:var(--you-ink)}.tally .ai{color:var(--ai-ink)}.mind{border-radius:var(--radius);background:var(--panel);padding:16px}.mind h2{margin:0 0 4px;font-size:19px;font-weight:750}.mind p{margin:0;font-size:14px}.toggle{border-bottom:1px solid var(--line);cursor:pointer;justify-content:space-between;align-items:center;gap:16px;min-height:60px;display:flex}.toggle b,.toggle small{display:block}.toggle b{font-weight:650}.toggle small{color:var(--soft);font-size:13px}.toggle input{appearance:none;background:color-mix(in srgb, var(--ink) 48%, var(--panel));cursor:pointer;border-radius:16px;flex:none;width:52px;height:32px;margin:0;transition:background-color .15s;position:relative}.toggle input:after{content:\"\";background:#fff;border-radius:50%;width:24px;height:24px;transition:transform .15s;position:absolute;top:4px;left:4px}.toggle input:checked{background:var(--accent)}.toggle input:checked:after{transform:translate(20px)}.legend{border-bottom:1px solid var(--line);padding:10px 0}.good-ai{color:var(--ai-ink);font-weight:700}.good-you{color:var(--you-ink);font-weight:700}.compare{gap:12px;padding-top:14px;display:grid}.compare ol{gap:10px;margin:0;padding:0;list-style:none;display:grid}.compare ol:empty,.compare p:empty{display:none}.compare li{grid-template-columns:1fr auto;gap:2px 12px;font-size:14px;display:grid}.compare li b{font-variant-numeric:tabular-nums}.compare li i{height:12px;width:max(4px, calc(var(--share) * 100%));background:var(--ai);border-radius:6px;grid-column:1/-1}@container (height>=640px){.layout{--gap:8px;--talk:110px;--around:314px}.chat p{padding:4px 12px;font-size:15px;line-height:1.27}.segments .face{width:28px;margin:3px 0 -1px;display:block}.segments:has(.face) span{align-content:center;font-size:14px;line-height:1.35}}@container (width>=720px){.layout{--gap:10px;--talk:150px;grid-template-columns:auto minmax(0,360px);column-gap:28px;padding:18px}.opponent{grid-template-areas:\"portrait chat\"\"status status\"}.chat:before{display:none}.layout>*{grid-column:2}.layout>.tray{--board:max(calc(var(--size) * var(--tap)), min(100cqw - 424px, 620px, 100cqh - 44px));grid-area:1/1/span 5;align-self:start;position:sticky;top:18px}}@container (width>=720px) and (height>=640px){.layout{--talk:220px}.opponent{grid-template-columns:84px minmax(0,1fr)}.portrait .face{width:80px}}@keyframes land{0%{opacity:0;transform:scale(1.5)translateY(-12%)}}@keyframes cheer{50%{transform:translateY(-8%)scale(1.06)}}@keyframes say{0%{opacity:0;transform:translateY(6px)}}@keyframes tap{50%{opacity:.45;transform:translateY(-3px)}}@keyframes breathe{50%{transform:translateY(1px)scale(1.03,.97)}}@keyframes snore{0%{opacity:0;transform:translate(-4px,8px)scale(.6)}40%{opacity:1}to{opacity:0;transform:translate(6px,-8px)scale(1.15)}}@keyframes hop{to{transform:translateY(-9%)rotate(8deg)}}@keyframes flex{0%{transform:rotate(-9deg)}to{transform:rotate(9deg)scale(1.06)}}@keyframes bow{30%,60%{transform:rotate(13deg)translateY(3%)}}@keyframes loom{50%{transform:scale(1.12)translateY(-3%)}}@keyframes meltdown{0%{transform:translate(-2%,1%)rotate(-2deg)}to{transform:translate(2%,-1%)rotate(2deg)}}.still *,.still :before,.still :after{transition:none!important;animation:none!important}.paused *{animation-play-state:paused!important}", ta = 1, na = {
	id: "tic-tac-toe",
	title: "Tic-tac-toe",
	controls: "Tap a square, or use the arrow keys and Enter"
};
function ra(e, t) {
	let r = e.shadowRoot ?? e.attachShadow({ mode: "open" }), i = document.createElement("style");
	i.textContent = ea, r.replaceChildren(i);
	let a = new di({
		root: r,
		createWorker: () => new n(),
		storageKey: `${t.storagePrefix}settings`,
		sound: t.sound,
		reducedMotion: t.reducedMotion,
		seed: t.seed ?? Date.now()
	});
	return {
		setPaused: (e) => a.setPaused(e),
		setSound: (e) => a.setSound(e),
		destroy() {
			a.destroy(), r.replaceChildren();
		}
	};
}
export { ta as contract, na as meta, ra as mount };
