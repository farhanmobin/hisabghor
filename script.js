(function(){
  "use strict";

  // ---- সাধারণ সহায়ক ফাংশন ----
  function fmt(n){
    // সংখ্যাকে কমা সহ দুই দশমিক পর্যন্ত দেখায়
    return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
  function nowLabel(){
    return new Date().toLocaleTimeString('bn-BD', { hour:'2-digit', minute:'2-digit' });
  }

  // ---- ইতিহাস (এই সেশনের জন্য মেমোরিতে রাখা হয়, পেজ রিলোড করলে মুছে যাবে) ----
  var history = [];
  var historyListEl = document.getElementById('historyList');

  function renderHistory(){
    if(history.length === 0){
      historyListEl.innerHTML = '<p class="empty-note">এখনো কোনো হিসাব করা হয়নি।</p>';
      return;
    }
    historyListEl.innerHTML = history.slice().reverse().map(function(row){
      var statusClass = row.ok ? 'ok' : 'bad';
      var statusText = row.ok ? '✅ মিলেছে' : '❌ মিলেনি';
      return '' +
        '<div class="history-row">' +
          '<span class="h-time">' + row.time + '</span>' +
          '<span class="h-values">সম্পদ ' + fmt(row.assets) + ' = দায় ' + fmt(row.liabilities) + ' + স্বত্ব ' + fmt(row.equity) + '</span>' +
          '<span class="h-status ' + statusClass + '">' + statusText + '</span>' +
        '</div>';
    }).join('');
  }

  // ---- ব্যালেন্স স্কেল অ্যানিমেশন ----
  var beamEl = document.getElementById('beam');
  var panLeft = document.getElementById('panLeft');
  var panRight = document.getElementById('panRight');

  function setScale(diff){
    // diff = সম্পদ - (দায়+স্বত্ব)
    var angle = 0;
    if(diff > 0) angle = -8;      // বাম পাল্লা ভারী হলে বাম দিকে হেলবে
    else if(diff < 0) angle = 8;  // ডান পাল্লা ভারী হলে ডান দিকে হেলবে
    beamEl.style.transform = 'rotate(' + angle + 'deg)';
    var balanced = Math.abs(diff) < 0.005;
    panLeft.setAttribute('fill', balanced ? 'var(--green-ok)' : (diff > 0 ? 'var(--red-ink)' : 'var(--ledger-green)'));
    panRight.setAttribute('fill', balanced ? 'var(--green-ok)' : (diff < 0 ? 'var(--red-ink)' : 'var(--ledger-green)'));
  }

  // ---- সমীকরণ ক্যালকুলেটর মডিউল ----
  var TOOLS = {
    equation: {
      els: {
        assets: document.getElementById('assets'),
        liabilities: document.getElementById('liabilities'),
        equity: document.getElementById('equity'),
      },
      banner: document.getElementById('resultBanner'),

      readValue: function(el){
        var v = el.value.trim();
        return v === '' ? null : parseFloat(v);
      },

      clearSolvedStyle: function(){
        document.querySelectorAll('.term').forEach(function(t){ t.classList.remove('solved'); });
      },

      showBanner: function(text, ok){
        this.banner.textContent = text;
        this.banner.className = 'result-banner ' + (ok ? 'ok' : 'bad');
        this.banner.hidden = false;
      },

      calculate: function(){
        var a = this.readValue(this.els.assets);
        var l = this.readValue(this.els.liabilities);
        var e = this.readValue(this.els.equity);
        var filled = [a, l, e].filter(function(v){ return v !== null; }).length;

        this.clearSolvedStyle();

        if(filled < 2){
          this.showBanner('⚠️ হিসাব করতে অন্তত দুইটি ঘরে মান দিন।', false);
          return;
        }

        if(filled === 2){
          // একটি অজানা মান বের করা
          if(a === null){
            a = l + e;
            this.els.assets.value = a;
            document.querySelector('[data-term="assets"]').classList.add('solved');
          } else if(l === null){
            l = a - e;
            this.els.liabilities.value = l;
            document.querySelector('[data-term="liabilities"]').classList.add('solved');
          } else {
            e = a - l;
            this.els.equity.value = e;
            document.querySelector('[data-term="equity"]').classList.add('solved');
          }
          this.showBanner('✅ অজানা মান বের করা হয়েছে।', true);
          setScale(0);
          history.push({ time: nowLabel(), assets:a, liabilities:l, equity:e, ok:true });
          renderHistory();
          return;
        }

        // filled === 3 → সমীকরণ মিলছে কিনা যাচাই
        var diff = a - (l + e);
        var ok = Math.abs(diff) < 0.005;
        if(ok){
          this.showBanner('✅ সমীকরণ মিলেছে — সম্পদ = দায় + মালিকানা স্বত্ব।', true);
        } else {
          var diffText = fmt(Math.abs(diff));
          var heavier = diff > 0 ? 'সম্পদ পাশ' : 'দায়+স্বত্ব পাশ';
          this.showBanner('❌ সমীকরণ মিলছে না। পার্থক্য: ৳ ' + diffText + ' (' + heavier + ' বেশি)', false);
        }
        setScale(diff);
        history.push({ time: nowLabel(), assets:a, liabilities:l, equity:e, ok:ok });
        renderHistory();
      },

      clear: function(){
        this.els.assets.value = '';
        this.els.liabilities.value = '';
        this.els.equity.value = '';
        this.banner.hidden = true;
        this.clearSolvedStyle();
        setScale(0);
      }
    }
    // ভবিষ্যতে নতুন টুল, যেমন journal, ratio ইত্যাদি এখানে একই প্যাটার্নে যোগ করা যাবে।
  };

  // ---- হিসাবের খাতা টগল ----
  var historyToggleBtn = document.getElementById('historyToggle');
  historyToggleBtn.addEventListener('click', function(){
    var expanded = historyToggleBtn.getAttribute('aria-expanded') === 'true';
    historyToggleBtn.setAttribute('aria-expanded', String(!expanded));
    historyListEl.hidden = expanded;
  });

  // ---- ট্যাব সুইচিং ----
  var tabButtons = document.querySelectorAll('.tab[data-tool]');
  var panels = document.querySelectorAll('.tool-panel[data-panel]');
  tabButtons.forEach(function(btn){
    btn.addEventListener('click', function(){
      tabButtons.forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      var target = btn.getAttribute('data-tool');
      panels.forEach(function(p){
        p.hidden = (p.getAttribute('data-panel') !== target);
      });
    });
  });

  // ---- জার্নাল এন্ট্রি রুল ইঞ্জিন ----
  // প্রতিটি রুলে test(text) লেনদেনের বিবরণ চেনে, build(text, amt, bank) ডেবিট/ক্রেডিট হিসাব ঠিক করে।
  // নতুন লেনদেনের ধরন যোগ করতে চাইলে এই তালিকায় আরেকটা { test, build } অবজেক্ট বসালেই হবে।
  function cashOrBank(bank){ return bank ? 'ব্যাংক হিসাব (Bank A/C)' : 'নগদ হিসাব (Cash A/C)'; }

  var JOURNAL_RULES = [
    { // কুঋণ
      test: function(t){ return t.includes('কুঋণ') || t.includes('অনাদায়ী'); },
      build: function(t, bank){ return { debit:'কুঋণ হিসাব (Bad Debts A/C)', credit:'দেনাদার হিসাব (Debtors A/C)', note:'সম্ভাব্য না-পাওয়া পাওনা খরচ হিসেবে ধরা হলো, দেনাদার কমলো।' }; }
    },
    { // অবচয়
      test: function(t){ return t.includes('অবচয়'); },
      build: function(t){
        var asset = t.includes('যন্ত্রপাতি') ? 'যন্ত্রপাতি' : (t.includes('আসবাবপত্র') ? 'আসবাবপত্র' : 'স্থায়ী সম্পদ');
        return { debit:'অবচয় খরচ হিসাব (Depreciation A/C)', credit:'সঞ্চিত অবচয় হিসাব — ' + asset, note: asset + 'র মূল্য ব্যবহারজনিত কারণে কমলো, খরচ বাড়লো।' };
      }
    },
    { // মালিকের ব্যক্তিগত উত্তোলন (Drawings)
      test: function(t){ return t.includes('উত্তোলন') && (t.includes('মালিক') || t.includes('ব্যক্তিগত')); },
      build: function(t, bank){ return { debit:'উত্তোলন হিসাব (Drawings A/C)', credit: cashOrBank(bank), note:'মালিক ব্যক্তিগত কাজে টাকা তুললেন, তাই মালিকানা স্বত্ব কমলো।' }; }
    },
    { // ব্যাংকে জমা
      test: function(t){ return t.includes('ব্যাংক') && (t.includes('জমা') && !t.includes('উত্তোলন')); },
      build: function(){ return { debit:'ব্যাংক হিসাব (Bank A/C)', credit:'নগদ হিসাব (Cash A/C)', note:'নগদ কমে ব্যাংক ব্যালেন্স বাড়লো।' }; }
    },
    { // ব্যাংক থেকে উত্তোলন (ব্যবসার জন্য)
      test: function(t){ return t.includes('ব্যাংক') && t.includes('উত্তোলন') && !t.includes('মালিক'); },
      build: function(){ return { debit:'নগদ হিসাব (Cash A/C)', credit:'ব্যাংক হিসাব (Bank A/C)', note:'ব্যাংক ব্যালেন্স কমে নগদ বাড়লো।' }; }
    },
    { // ঋণ গ্রহণ
      test: function(t){ return t.includes('ঋণ') && (t.includes('গ্রহণ') || t.includes('নিলেন') || t.includes('নেওয়া')); },
      build: function(t, bank){ return { debit: cashOrBank(bank), credit:'ঋণ হিসাব (Loan A/C)', note:'ঋণ নেওয়ায় সম্পদ ও দায় দুটোই বাড়লো।' }; }
    },
    { // ঋণ পরিশোধ
      test: function(t){ return t.includes('ঋণ') && (t.includes('পরিশোধ') || t.includes('শোধ')); },
      build: function(t, bank){ return { debit:'ঋণ হিসাব (Loan A/C)', credit: cashOrBank(bank), note:'ঋণ শোধ করায় দায় কমলো, নগদ/ব্যাংকও কমলো।' }; }
    },
    { // মূলধন বিনিয়োগ
      test: function(t){ return t.includes('মূলধন') && (t.includes('বিনিয়োগ') || t.includes('আনয়ন') || t.includes('আনলেন') || t.includes('শুরু')); },
      build: function(t, bank){ return { debit: cashOrBank(bank), credit:'মূলধন হিসাব (Capital A/C)', note:'ব্যবসায় নতুন সম্পদ ঢুকলো এবং মালিকানা স্বত্ব বাড়লো।' }; }
    },
    { // স্থায়ী সম্পদ ক্রয় (আসবাবপত্র/যন্ত্রপাতি/জমি/ভবন/যানবাহন/কম্পিউটার)
      test: function(t){ return t.includes('ক্রয়') && /আসবাবপত্র|যন্ত্রপাতি|জমি|ভবন|দালান|যানবাহন|গাড়ি|কম্পিউটার/.test(t); },
      build: function(t, bank){
        var m = t.match(/আসবাবপত্র|যন্ত্রপাতি|জমি|ভবন|দালান|যানবাহন|গাড়ি|কম্পিউটার/);
        var asset = m ? m[0] : 'স্থায়ী সম্পদ';
        var credit = t.includes('ধারে') ? 'পাওনাদার হিসাব (Creditors A/C)' : cashOrBank(bank);
        return { debit: asset + ' হিসাব', credit: credit, note: asset + ' কিনে ব্যবসার সম্পদ বাড়লো।' };
      }
    },
    { // ক্রয় ফেরত
      test: function(t){ return t.includes('ক্রয়') && t.includes('ফেরত'); },
      build: function(){ return { debit:'পাওনাদার হিসাব (Creditors A/C)', credit:'ক্রয় ফেরত হিসাব (Purchase Return A/C)', note:'কেনা পণ্য ফেরত দেওয়ায় পাওনাদারের কাছে দায় কমলো।' }; }
    },
    { // বিক্রয় ফেরত
      test: function(t){ return t.includes('বিক্রয়') && t.includes('ফেরত'); },
      build: function(){ return { debit:'বিক্রয় ফেরত হিসাব (Sales Return A/C)', credit:'দেনাদার হিসাব (Debtors A/C)', note:'বিক্রি করা পণ্য ফেরত এলে দেনাদারের কাছে পাওনা কমলো।' }; }
    },
    { // ধারে পণ্য ক্রয়
      test: function(t){ return t.includes('ক্রয়') && t.includes('ধারে'); },
      build: function(){ return { debit:'ক্রয় হিসাব (Purchases A/C)', credit:'পাওনাদার হিসাব (Creditors A/C)', note:'ধারে কেনায় পণ্য বাড়লো, সাথে সাথে দায়ও বাড়লো।' }; }
    },
    { // নগদে/ব্যাংকে পণ্য ক্রয়
      test: function(t){ return t.includes('ক্রয়'); },
      build: function(t, bank){ return { debit:'ক্রয় হিসাব (Purchases A/C)', credit: cashOrBank(bank), note:'পণ্য কেনায় নগদ/ব্যাংক কমলো।' }; }
    },
    { // ধারে পণ্য বিক্রয়
      test: function(t){ return t.includes('বিক্রয়') && t.includes('ধারে'); },
      build: function(){ return { debit:'দেনাদার হিসাব (Debtors A/C)', credit:'বিক্রয় হিসাব (Sales A/C)', note:'ধারে বিক্রি করায় ক্রেতার কাছে পাওনা তৈরি হলো।' }; }
    },
    { // নগদে/ব্যাংকে পণ্য বিক্রয়
      test: function(t){ return t.includes('বিক্রয়'); },
      build: function(t, bank){ return { debit: cashOrBank(bank), credit:'বিক্রয় হিসাব (Sales A/C)', note:'পণ্য বিক্রি করায় নগদ/ব্যাংক বাড়লো।' }; }
    },
  ];

  // সাধারণ খরচ/আয় — শব্দ চিনে বলে দেয় এটা খরচ নাকি আয়
  var EXPENSE_WORDS = [
    ['বেতন', 'বেতন খরচ হিসাব (Salary A/C)'],
    ['মজুরি', 'মজুরি খরচ হিসাব (Wages A/C)'],
    ['ভাড়া', 'ভাড়া খরচ হিসাব (Rent A/C)'],
    ['বিজ্ঞাপন', 'বিজ্ঞাপন খরচ হিসাব (Advertisement A/C)'],
    ['বিদ্যুৎ', 'বিদ্যুৎ বিল হিসাব (Electricity A/C)'],
    ['বিমা', 'বিমা প্রিমিয়াম হিসাব (Insurance A/C)'],
    ['কমিশন', 'কমিশন খরচ হিসাব (Commission A/C)'],
    ['সুদ', 'সুদ খরচ হিসাব (Interest A/C)'],
    ['স্টেশনারি', 'স্টেশনারি খরচ হিসাব (Stationery A/C)'],
    ['লেখার সামগ্রী', 'স্টেশনারি খরচ হিসাব (Stationery A/C)'],
    ['পরিবহন', 'পরিবহন খরচ হিসাব (Carriage A/C)'],
  ];
  var INCOME_WORDS = [
    ['ভাড়া', 'ভাড়া আয় হিসাব (Rent Income A/C)'],
    ['কমিশন', 'কমিশন আয় হিসাব (Commission Income A/C)'],
    ['সুদ', 'সুদ আয় হিসাব (Interest Income A/C)'],
  ];

  function tryExpenseIncome(text, bank){
    var isIncome = /প্রাপ্তি|পেলাম|আদায়|পাওয়া গেলো|আয় হলো/.test(text);
    var list = isIncome ? INCOME_WORDS : EXPENSE_WORDS;
    for(var i=0;i<list.length;i++){
      if(text.includes(list[i][0])){
        if(isIncome){
          return { debit: cashOrBank(bank), credit: list[i][1], note:'আয় হওয়ায় নগদ/ব্যাংক বাড়লো।' };
        }
        return { debit: list[i][1], credit: cashOrBank(bank), note:'খরচ হওয়ায় নগদ/ব্যাংক কমলো এবং মালিকানা স্বত্ব কমলো।' };
      }
    }
    return null;
  }

  var journalTextEl = document.getElementById('journalText');
  var journalAmountEl = document.getElementById('journalAmount');
  var journalResultEl = document.getElementById('journalResult');

  function renderJournal(entry, amount){
    if(!entry){
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = 'দুঃখিত, এই লেনদেনটি চেনা যায়নি। নিচের তালিকা থেকে কাছাকাছি একটা বেছে নাও, অথবা আরেকটু স্পষ্ট করে লেখো (যেমনঃ "নগদে", "ধারে", "প্রদান", "প্রাপ্তি" শব্দ ব্যবহার করে)।';
      return;
    }
    journalResultEl.hidden = false;
    journalResultEl.className = 'journal-result';
    journalResultEl.innerHTML =
      '<div class="journal-entry">' +
        '<div class="journal-row journal-debit">' +
          '<span class="j-account">' + entry.debit + '</span>' +
          '<span class="j-dr">ডেবিট</span>' +
          '<span class="j-amt">৳ ' + fmt(amount) + '</span>' +
        '</div>' +
        '<div class="journal-row journal-credit">' +
          '<span class="j-to">প্রতি</span>' +
          '<span class="j-account">' + entry.credit + '</span>' +
          '<span class="j-amt">৳ ' + fmt(amount) + '</span>' +
        '</div>' +
      '</div>' +
      '<p class="journal-note">(বিবরণঃ ' + entry.note + ')</p>';
  }

  function runJournal(){
    var text = journalTextEl.value.trim();
    var amt = parseFloat(journalAmountEl.value);
    if(!text){
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = 'আগে লেনদেনের বিবরণ লেখো।';
      return;
    }
    if(isNaN(amt)){ amt = 0; }
    var bank = text.includes('ব্যাংক');
    var entry = null;
    for(var i=0;i<JOURNAL_RULES.length;i++){
      if(JOURNAL_RULES[i].test(text)){
        entry = JOURNAL_RULES[i].build(text, bank);
        break;
      }
    }
    if(!entry){ entry = tryExpenseIncome(text, bank); }
    renderJournal(entry, amt);
  }

  document.getElementById('journalBtn').addEventListener('click', runJournal);
  document.getElementById('journalClearBtn').addEventListener('click', function(){
    journalTextEl.value = '';
    journalAmountEl.value = '';
    journalResultEl.hidden = true;
  });

  var JOURNAL_EXAMPLES = [
    'মালিক নগদ মূলধন বিনিয়োগ করলেন',
    'নগদে পণ্য ক্রয় করা হলো',
    'ধারে পণ্য ক্রয় করা হলো',
    'নগদে পণ্য বিক্রয় করা হলো',
    'ধারে পণ্য বিক্রয় করা হলো',
    'বেতন প্রদান করা হলো',
    'ভাড়া প্রদান করা হলো',
    'আসবাবপত্র ক্রয় করা হলো',
    'ব্যাংকে জমা দেওয়া হলো',
    'ব্যাংক থেকে উত্তোলন করা হলো',
    'মালিক ব্যক্তিগত উত্তোলন করলেন',
    'ঋণ গ্রহণ করা হলো',
  ];
  var chipRow = document.getElementById('journalChips');
  JOURNAL_EXAMPLES.forEach(function(ex){
    var chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = ex;
    chip.addEventListener('click', function(){
      journalTextEl.value = ex;
      if(!journalAmountEl.value){ journalAmountEl.value = 1000; }
      runJournal();
    });
    chipRow.appendChild(chip);
  });

  document.getElementById('calcBtn').addEventListener('click', function(){
    TOOLS.equation.calculate();
  });
  document.getElementById('clearBtn').addEventListener('click', function(){
    TOOLS.equation.clear();
  });

  // এন্টার চাপলেও হিসাব হবে
  ['assets','liabilities','equity'].forEach(function(id){
    document.getElementById(id).addEventListener('keydown', function(ev){
      if(ev.key === 'Enter'){ TOOLS.equation.calculate(); }
    });
  });

})();