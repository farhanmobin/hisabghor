(function(){
  "use strict";

  // ==========================================
  // ১. সাধারণ সহায়ক ফাংশন (Utility Functions)
  // ==========================================
  function fmt(n){
    return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function nowLabel(){
    return new Date().toLocaleTimeString('bn-BD', { hour:'2-digit', minute:'2-digit' });
  }

  // বাংলা সংখ্যাকে ইংরেজি সংখ্যায় রূপান্তর
  function bnToEnDigits(str){
    if(!str) return '';
    var bn = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
    return str.toString().replace(/[০-৯]/g, function(w){
      return bn.indexOf(w);
    });
  }

  // টেক্সট থেকে মান বের করার ফাংশন
  function extractAmount(str){
    if(!str) return null;

    var text = bnToEnDigits(str);
    text = text.replace(/,/g, '');

    // Quantities বাদ দেওয়ার রেজেক্স
    var qtyRegex = /\b\d+(\.\d+)?\s*(টি|pcs|piece|pieces|unit|units|কেজি|kg|বস্তা|বাক্স|carton|cartons|packet|packets|লিটার|liter|liters|ডজন|dozen)\b/gi;
    var textWithoutQty = text.replace(qtyRegex, '');

    var currRegex = /(?:৳|tk\.?|bdt|taka|টাকা|টাকায়|টাকার)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:৳|tk\.?|bdt|taka|টাকা|টাকায়|টাকার)/i;
    var matchCurr = textWithoutQty.match(currRegex);
    if (matchCurr) {
      var val = matchCurr[1] || matchCurr[2];
      if (val) return parseFloat(val);
    }

    var matchRemaining = textWithoutQty.match(/\d+(\.\d+)?/);
    if (matchRemaining) {
      return parseFloat(matchRemaining[0]);
    }

    return null;
  }

  // ==========================================
  // ২. ইতিহাস (History Management)
  // ==========================================
  var history = [];
  var historyListEl = document.getElementById('historyList');

  function renderHistory(){
    if(!historyListEl) return;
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

  // ==========================================
  // ৩. ব্যালেন্স স্কেল অ্যানিমেশন
  // ==========================================
  var beamEl = document.getElementById('beam');
  var panLeft = document.getElementById('panLeft');
  var panRight = document.getElementById('panRight');

  function setScale(diff){
    if(!beamEl) return;
    var angle = 0;
    if(diff > 0) angle = -8;
    else if(diff < 0) angle = 8;
    beamEl.style.transform = 'rotate(' + angle + 'deg)';
    var balanced = Math.abs(diff) < 0.005;
    if(panLeft) panLeft.setAttribute('fill', balanced ? 'var(--green-ok)' : (diff > 0 ? 'var(--red-ink)' : 'var(--ledger-green)'));
    if(panRight) panRight.setAttribute('fill', balanced ? 'var(--green-ok)' : (diff < 0 ? 'var(--red-ink)' : 'var(--ledger-green)'));
  }

  // ==========================================
  // ৪. হিসাব সমীকরণ মডিউল (Accounting Equation - Manual)
  // ==========================================
  var TOOLS = {
    equation: {
      els: {
        assets: document.getElementById('assets'),
        liabilities: document.getElementById('liabilities'),
        equity: document.getElementById('equity'),
      },
      banner: document.getElementById('resultBanner'),

      readValue: function(el){
        if(!el) return null;
        var v = el.value.trim();
        return v === '' ? null : extractAmount(v);
      },

      clearSolvedStyle: function(){
        document.querySelectorAll('.term').forEach(function(t){ t.classList.remove('solved'); });
      },

      showBanner: function(text, ok){
        if(!this.banner) return;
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
        if(this.els.assets) this.els.assets.value = '';
        if(this.els.liabilities) this.els.liabilities.value = '';
        if(this.els.equity) this.els.equity.value = '';
        if(this.banner) this.banner.hidden = true;
        this.clearSolvedStyle();
        setScale(0);
      }
    }
  };

  // ==========================================
  // ৫. ডিকশনারি ও রুল ইঞ্জিন (Journal Entry Engine)
  // ==========================================

  var DICT = {
    bank: ['ব্যাংক', 'bank', 'check', 'cheque', 'বিকাশ', 'bkash', 'nagad'],
    credit: ['ধারে', 'বাকিতে', 'credit', 'on account', 'on credit'],
    cash: ['নগদ', 'নগদে', 'cash'],
    return: ['ফেরত', 'return', 'returned'],
    outstanding: ['অনাদায়ী', 'বকেয়া', 'প্রাপ্য', 'due', 'outstanding', 'accrued', 'unpaid'],
    advance: ['অগ্রিম', 'প্রিপেইড', 'advance', 'prepaid', 'unearned'],
    received: ['প্রাপ্তি', 'পেলাম', 'আদায়', 'পাওয়া', 'received', 'collected'],
    paid: ['প্রদান', 'দেওয়া', 'পরিশোধ', 'paid', 'given', 'settled'],
  };

  function hasWord(text, keywords){
    var lText = text.toLowerCase();
    return keywords.some(function(kw){
      return lText.includes(kw.toLowerCase());
    });
  }

  function getMode(text){
    if(hasWord(text, DICT.bank)) return { key: 'bank', name: 'ব্যাংক হিসাব (Bank A/C)' };
    if(hasWord(text, DICT.credit)) return { key: 'credit', name: null };
    return { key: 'cash', name: 'নগদ হিসাব (Cash A/C)' };
  }

  var REL_WORDS = ['নিকট হতে', 'কাছ থেকে', 'নিকট', 'হতে', 'বরাবর', 'from', 'to'];

  function extractPartyName(text) {
    var isCash = hasWord(text, DICT.cash) || hasWord(text, DICT.bank);
    var cleanText = text.trim();

    for (var i = 0; i < REL_WORDS.length; i++) {
      var rel = REL_WORDS[i];
      var idx = cleanText.toLowerCase().indexOf(rel.toLowerCase());
      if (idx > 0) {
        var prefix = cleanText.substring(0, idx).trim();
        var words = prefix.split(/\s+/);
        if (words.length > 0) {
          var rawName = words[words.length - 1];
          var candidate = rawName.replace(/(ের|এর)$/, '').trim();
          var stopWords = ['পণ্য', 'মাল', 'দ্রব্য', 'নগদে', 'ধারে', 'বাকিতে', 'cash', 'credit', 'সেবা', 'service'];
          if (candidate && !stopWords.includes(candidate.toLowerCase())) {
            var formatted = candidate.charAt(0).toUpperCase() + candidate.slice(1);
            return { name: formatted, isCash: isCash };
          }
        }
      }
    }

    var engMatch = cleanText.match(/(?:from|to)\s+([A-Za-z0-9]+)/i);
    if (engMatch && engMatch[1]) {
      var name = engMatch[1].charAt(0).toUpperCase() + engMatch[1].slice(1).toLowerCase();
      return { name: name, isCash: isCash };
    }

    return { name: null, isCash: isCash };
  }

  function extractMultipleAssets(text, fallbackAmt) {
    var assets = [
      { name: 'নগদ হিসাব (Cash A/C)', keys: ['cash', 'নগদ'] },
      { name: 'ব্যাংক হিসাব (Bank A/C)', keys: ['bank', 'ব্যাংক', 'cheque', 'check'] },
      { name: 'বিল্ডিং/দালানকোঠা হিসাব (Building A/C)', keys: ['building', 'বিল্ডিং', 'দালানকোঠা', 'ভবন'] },
      { name: 'যন্ত্রপাতি হিসাব (Equipment A/C)', keys: ['equipment', 'machinery', 'যন্ত্রপাতি', 'কম্পিউটার'] },
      { name: 'আসবাবপত্র হিসাব (Furniture A/C)', keys: ['furniture', 'আসবাবপত্র'] },
      { name: 'সাপ্লাইজ হিসাব (Supplies A/C)', keys: ['supplies', 'সাপ্লাইজ'] },
      { name: 'জমি হিসাব (Land A/C)', keys: ['land', 'জমি'] }
    ];

    var foundDebits = [];

    assets.forEach(function(asset) {
      asset.keys.forEach(function(key) {
        var pattern = new RegExp(key + '(?:\\s+Tk\\.?|\\s+টাকা|\\s*:)?\\s*([০-৯\\d,\\.]+)', 'i');
        var match = text.match(pattern);
        if(!match) {
          var revPattern = new RegExp('([০-৯\\d,\\.]+)\\s*(?:Tk\\.?|টাকা)?\\s*' + key, 'i');
          match = text.match(revPattern);
        }

        if(match) {
          var val = extractAmount(match[1]);
          if(val !== null && !foundDebits.some(function(d){ return d.account === asset.name; })) {
            foundDebits.push({ account: asset.name, amount: val });
          }
        }
      });
    });

    if(foundDebits.length === 0) {
      var m = getMode(text);
      var defaultDr = m.key === 'bank' ? m.name : 'নগদ হিসাব (Cash A/C)';
      foundDebits.push({ account: defaultDr, amount: fallbackAmt });
    }

    return foundDebits;
  }

  var SALES_KEYWORDS = ['বিক্রয়', 'বিক্রি', 'sold', 'sale', 'sales', 'পণ্য বিক্রয়', 'মাল বিক্রয়', 'দ্রব্য বিক্রয়', 'sold goods'];
  var PURCHASE_KEYWORDS = ['ক্রয়', 'purchased', 'purchase', 'পণ্য ক্রয়', 'মাল ক্রয়', 'দ্রব্য ক্রয়', 'purchased goods', 'bought goods'];
  var SERVICE_KEYWORDS = ['service', 'services', 'সেবা', 'earned revenue', 'service revenue', 'provided service'];

  function extractSalePartyName(text) {
    var cleanText = text.trim();

    var engMatch = cleanText.match(/\bto\s+(?:mr\.?|m\/s|messrs)?\s*([a-z0-9]+)/i);
    if (engMatch && engMatch[1]) {
      var candidateEng = engMatch[1].trim();
      var stopWordsEng = ['cash', 'credit', 'goods', 'sale', 'sales', 'sold', 'bank', 'service', 'services'];
      if (!stopWordsEng.includes(candidateEng.toLowerCase())) {
        return candidateEng.charAt(0).toUpperCase() + candidateEng.slice(1);
      }
    }

    var rels = ['নিকট', 'কাছে', 'বরাবর'];
    for (var i = 0; i < rels.length; i++) {
      var rel = rels[i];
      var pattern = new RegExp('(?:^|\\s+)(.+?)\\s+' + rel + '(?:\\s+|$)', 'i');
      var match = cleanText.match(pattern);
      if (match && match[1]) {
        var words = match[1].trim().split(/\s+/);
        var rawName = words[words.length - 1];
        var candidate = rawName.replace(/(ের|এর)$/, '').trim();
        var stopWords = ['পণ্য', 'মাল', 'দ্রব্য', 'নগদে', 'ধারে', 'বাকিতে', 'cash', 'credit', 'goods', 'sold', 'সেবা', 'service'];
        if (candidate && !stopWords.includes(candidate.toLowerCase())) {
          return candidate.charAt(0).toUpperCase() + candidate.slice(1);
        }
      }
    }
    return null;
  }

  var JOURNAL_RULES = [
    // ১. ক্যাপিটাল / মূলধন
    {
      keywords: ['মূলধন', 'ক্যাপিটাল', 'capital', 'invested', 'started business', 'বিনিয়োগ', 'ব্যবসা শুরু'],
      build: function(text, fallbackAmt){
        var debits = extractMultipleAssets(text, fallbackAmt);
        var totalAmt = debits.reduce(function(sum, d){ return sum + d.amount; }, 0);

        return {
          debits: debits,
          credit: 'মূলধন হিসাব (Capital A/C)',
          creditAmount: totalAmt,
          note: 'Being capital invested into the business.',
          narration: '(Being capital invested into the business.)'
        };
      }
    },
    // ২. উত্তোলন / Drawings
    {
      keywords: ['উত্তোলন', 'drawing', 'drawings', 'withdrew', 'personal use', 'ব্যক্তিগত'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        var cr = m.key === 'bank' ? m.name : 'নগদ হিসাব (Cash A/C)';
        return {
          debits: [{ account: 'উত্তোলন হিসাব (Drawings A/C)', amount: fallbackAmt }],
          credit: cr,
          creditAmount: fallbackAmt,
          note: 'Being cash/bank withdrawn for personal use.',
          narration: '(Being cash withdrawn for personal use.)'
        };
      }
    },
    // Service Revenue (সেবা আয়) Rule for Journal
    {
      keywords: SERVICE_KEYWORDS,
      match: function(text){
        return hasWord(text, SERVICE_KEYWORDS);
      },
      build: function(text, fallbackAmt){
        var isCredit = hasWord(text, DICT.credit);
        var isBank = hasWord(text, DICT.bank);
        var dr = isCredit ? 'দেনাদার হিসাব (Accounts Receivable A/C)' : (isBank ? 'ব্যাংক হিসাব (Bank A/C)' : 'নগদ হিসাব (Cash A/C)');
        return {
          debits: [{ account: dr, amount: fallbackAmt }],
          credit: 'সেবা আয় হিসাব (Service Revenue A/C)',
          creditAmount: fallbackAmt,
          note: 'Being service rendered.',
          narration: '(Being service provided.)'
        };
      }
    },
    // ৩. পণ্য বিক্রয় / Sales
    {
      keywords: SALES_KEYWORDS,
      match: function(text){
        return hasWord(text, SALES_KEYWORDS);
      },
      build: function(text, fallbackAmt){
        if(hasWord(text, DICT.return)){
          var crReturn = hasWord(text, DICT.credit) ? 'দেনাদার হিসাব (Accounts Receivable A/C)' : 'নগদ হিসাব (Cash A/C)';
          return {
            debits: [{ account: 'বিক্রয় ফেরত হিসাব (Sales Return A/C)', amount: fallbackAmt }],
            credit: crReturn,
            creditAmount: fallbackAmt,
            note: 'Being goods returned by customer.',
            narration: '(Being goods returned by customer.)'
          };
        }

        var isCashSale = hasWord(text, ['নগদে', 'cash']);
        var partyName = extractSalePartyName(text);

        if (partyName && !isCashSale) {
          return {
            debits: [{ account: partyName + ' A/C', amount: fallbackAmt }],
            credit: 'Sales A/C',
            creditAmount: fallbackAmt,
            note: 'Being goods sold on credit to ' + partyName + '.',
            narration: '(Being goods sold on credit to ' + partyName + '.)'
          };
        } else if (isCashSale) {
          return {
            debits: [{ account: 'Cash A/C', amount: fallbackAmt }],
            credit: 'Sales A/C',
            creditAmount: fallbackAmt,
            note: 'Being goods sold for cash.',
            narration: '(Being goods sold for cash.)'
          };
        } else {
          var m = getMode(text);
          var dr = m.key === 'credit' ? 'Accounts Receivable A/C' : (m.key === 'bank' ? m.name : 'Cash A/C');
          return {
            debits: [{ account: dr, amount: fallbackAmt }],
            credit: 'Sales A/C',
            creditAmount: fallbackAmt,
            note: 'Being goods sold.',
            narration: '(Being goods sold.)'
          };
        }
      }
    },
    // ৪. পণ্য ক্রয় / Purchase
    {
      keywords: PURCHASE_KEYWORDS,
      match: function(text){
        if (hasWord(text, SALES_KEYWORDS)) return false;
        return hasWord(text, PURCHASE_KEYWORDS);
      },
      build: function(text, fallbackAmt){
        if(hasWord(text, DICT.return)){
          var dr = hasWord(text, DICT.credit) ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : 'নগদ হিসাব (Cash A/C)';
          return {
            debits: [{ account: dr, amount: fallbackAmt }],
            credit: 'ক্রয় ফেরত হিসাব (Purchase Return A/C)',
            creditAmount: fallbackAmt,
            note: 'Being goods returned to supplier.',
            narration: '(Being goods returned to supplier.)'
          };
        }

        var party = extractPartyName(text);
        var m = getMode(text);
        var cr = 'নগদ হিসাব (Cash A/C)';

        if(!party.isCash && (party.name || m.key === 'credit')) {
          cr = party.name ? (party.name + ' হিসাব (' + party.name + ' A/C)') : 'পাওনাদার হিসাব (Accounts Payable A/C)';
        } else if(party.isCash && m.key === 'bank') {
          cr = m.name;
        }

        return {
          debits: [{ account: 'ক্রয় হিসাব (Purchase A/C)', amount: fallbackAmt }],
          credit: cr,
          creditAmount: fallbackAmt,
          note: 'Being goods purchased.',
          narration: '(Being goods purchased.)'
        };
      }
    },
    // ৫. আসবাবপত্র / Furniture
    {
      keywords: ['আসবাবপত্র', 'furniture'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return {
          debits: [{ account: 'আসবাবপত্র হিসাব (Furniture A/C)', amount: fallbackAmt }],
          credit: cr,
          creditAmount: fallbackAmt,
          note: 'Being furniture purchased.',
          narration: '(Being furniture purchased.)'
        };
      }
    },
    // ৬. যন্ত্রপাতি / Equipment / Machinery
    {
      keywords: ['যন্ত্রপাতি', 'কম্পিউটার', 'equipment', 'machinery', 'computer', 'মেশিন'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return {
          debits: [{ account: 'যন্ত্রপাতি হিসাব (Equipment A/C)', amount: fallbackAmt }],
          credit: cr,
          creditAmount: fallbackAmt,
          note: 'Being equipment purchased.',
          narration: '(Being equipment purchased.)'
        };
      }
    },
    // ৭. জমি / দালানকোঠা / Land / Building
    {
      keywords: ['জমি', 'দালানকোঠা', 'ভবন', 'land', 'building'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return {
          debits: [{ account: 'জমি ও দালানকোঠা হিসাব (Land & Building A/C)', amount: fallbackAmt }],
          credit: cr,
          creditAmount: fallbackAmt,
          note: 'Being land/building acquired.',
          narration: '(Being land/building acquired.)'
        };
      }
    },
    // ৮. সাপ্লাইজ / Supplies
    {
      keywords: ['সাপ্লাইজ', 'supplies'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return {
          debits: [{ account: 'সাপ্লাইজ হিসাব (Supplies A/C)', amount: fallbackAmt }],
          credit: cr,
          creditAmount: fallbackAmt,
          note: 'Being supplies purchased.',
          narration: '(Being supplies purchased.)'
        };
      }
    },
    // ৯. ব্যাংকে জমা ও উত্তোলন / Bank transactions
    {
      keywords: ['ব্যাংকে জমা', 'deposited into bank', 'opened bank account', 'ব্যাংক অ্যাকাউন্ট'],
      build: function(text, fallbackAmt){
        return {
          debits: [{ account: 'ব্যাংক হিসাব (Bank A/C)', amount: fallbackAmt }],
          credit: 'নগদ হিসাব (Cash A/C)',
          creditAmount: fallbackAmt,
          note: 'Being cash deposited into bank.',
          narration: '(Being cash deposited into bank.)'
        };
      }
    },
    {
      keywords: ['ব্যাংক হতে উত্তোলন', 'withdrew from bank', 'withdrawn from bank'],
      build: function(text, fallbackAmt){
        if(hasWord(text, DICT.advance) || hasWord(text, ['ব্যক্তিগত', 'personal'])){
          return {
            debits: [{ account: 'উত্তোলন হিসাব (Drawings A/C)', amount: fallbackAmt }],
            credit: 'ব্যাংক হিসাব (Bank A/C)',
            creditAmount: fallbackAmt,
            note: 'Being money withdrawn from bank for personal use.',
            narration: '(Being money withdrawn from bank for personal use.)'
          };
        }
        return {
          debits: [{ account: 'নগদ হিসাব (Cash A/C)', amount: fallbackAmt }],
          credit: 'ব্যাংক হিসাব (Bank A/C)',
          creditAmount: fallbackAmt,
          note: 'Being cash withdrawn from bank for office use.',
          narration: '(Being cash withdrawn from bank for office use.)'
        };
      }
    },
    // ১০. ঋণগ্রহণ ও পরিশোধ / Loan
    {
      keywords: ['ঋণ', 'loan', 'borrowed'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        if(hasWord(text, DICT.paid) || hasWord(text, ['শোধ', 'পরিশোধ', 'repaid'])){
          return {
            debits: [{ account: 'ঋণ হিসাব (Loan A/C)', amount: fallbackAmt }],
            credit: m.name,
            creditAmount: fallbackAmt,
            note: 'Being loan repaid.',
            narration: '(Being loan repaid.)'
          };
        }
        return {
          debits: [{ account: m.name, amount: fallbackAmt }],
          credit: 'ঋণ হিসাব (Loan A/C)',
          creditAmount: fallbackAmt,
          note: 'Being loan taken.',
          narration: '(Being loan taken.)'
        };
      }
    },
    // ১১. দেনাদার হতে প্রাপ্তি / Collection from Debtors
    {
      keywords: ['দেনাদার', 'গ্রাহক', 'debtor', 'debtors', 'accounts receivable', 'customer'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        return {
          debits: [{ account: m.name, amount: fallbackAmt }],
          credit: 'দেনাদার হিসাব (Accounts Receivable A/C)',
          creditAmount: fallbackAmt,
          note: 'Being amount received from customer.',
          narration: '(Being collection from accounts receivable.)'
        };
      }
    },
    // ১২. পাওনাদারকে পরিশোধ / Payment to Creditors
    {
      keywords: ['পাওনাদার', 'সরবরাহকারী', 'creditor', 'creditors', 'accounts payable', 'supplier'],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        return {
          debits: [{ account: 'পাওনাদার হিসাব (Accounts Payable A/C)', amount: fallbackAmt }],
          credit: m.name,
          creditAmount: fallbackAmt,
          note: 'Being payment made to supplier.',
          narration: '(Being payment made to accounts payable.)'
        };
      }
    },
    // ১৩. সাধারণ খরচসমূহ (Expenses)
    {
      keywords: [
        'বেতন', 'salary', 'salaries',
        'ভাড়া', 'rent',
        'মজুরি', 'wage', 'wages',
        'বিদ্যুৎ', 'ইউটিলিটি', 'utility', 'utilities', 'bill',
        'বিজ্ঞাপন', 'advertisement', 'advertising',
        'পরিবহন', 'ক্যারিজ', 'freight', 'carriage',
        'মনিহারি', 'স্টেশনারি', 'stationery', 'office supplies expense',
        'সুদ', 'interest',
        'কমিশন', 'commission',
        'মেরামত', 'repair', 'repairs', 'maintenance',
        'কর', 'tax', 'taxes'
      ],
      build: function(text, fallbackAmt){
        var m = getMode(text);
        var isReceived = hasWord(text, DICT.received) || hasWord(text, ['আয়', 'earning', 'earned']);
        
        var expName = 'সাধারণ খরচ (Expense A/C)';
        if(hasWord(text, ['বেতন', 'salary', 'salaries'])) expName = 'বেতন খরচ হিসাব (Salary Expense A/C)';
        else if(hasWord(text, ['ভাড়া', 'rent'])) expName = isReceived ? 'ভাড়া আয় হিসাব (Rent Income A/C)' : 'ভাড়া খরচ হিসাব (Rent Expense A/C)';
        else if(hasWord(text, ['মজুরি', 'wage', 'wages'])) expName = 'মজুরি খরচ হিসাব (Wages Expense A/C)';
        else if(hasWord(text, ['বিদ্যুৎ', 'ইউটিলিটি', 'utility', 'utilities', 'bill'])) expName = 'ইউটিলিটি খরচ হিসাব (Utility Expense A/C)';
        else if(hasWord(text, ['বিজ্ঞাপন', 'advertisement', 'advertising'])) expName = 'বিজ্ঞাপন খরচ হিসাব (Advertising Expense A/C)';
        else if(hasWord(text, ['পরিবহন', 'ক্যারিজ', 'freight', 'carriage'])) expName = 'পরিবহন খরচ হিসাব (Carriage Expense A/C)';
        else if(hasWord(text, ['মনিহারি', 'স্টেশনারি', 'stationery'])) expName = 'মনিহারি খরচ হিসাব (Stationery Expense A/C)';
        else if(hasWord(text, ['সুদ', 'interest'])) expName = isReceived ? 'সুদ আয় হিসাব (Interest Income A/C)' : 'সুদ খরচ হিসাব (Interest Expense A/C)';
        else if(hasWord(text, ['কমিশন', 'commission'])) expName = isReceived ? 'কমিশন আয় হিসাব (Commission Income A/C)' : 'কমিশন খরচ হিসাব (Commission Expense A/C)';

        if(isReceived){
          return {
            debits: [{ account: m.name, amount: fallbackAmt }],
            credit: expName,
            creditAmount: fallbackAmt,
            note: 'Being income received.',
            narration: '(Being income received.)'
          };
        }

        return {
          debits: [{ account: expName, amount: fallbackAmt }],
          credit: m.name,
          creditAmount: fallbackAmt,
          note: 'Being expense paid.',
          narration: '(Being expense paid.)'
        };
      }
    }
  ];

  // ==========================================
  // ৬. Reusable Multi-Transaction Input Component
  // ==========================================
  function renumberTransactions(container) {
    if (!container) return;
    var txList = container.querySelector('.tx-list');
    if (!txList) return;
    var items = txList.querySelectorAll('.tx-item');

    items.forEach(function(item, index) {
      var txNum = index + 1;
      var titleEl = item.querySelector('.tx-title');
      if (titleEl) {
        titleEl.textContent = 'Transaction ' + txNum;
      }
      var textareaEl = item.querySelector('textarea');
      if (textareaEl) {
        textareaEl.setAttribute('placeholder', 'যেমনঃ Transaction ' + txNum + ' বিবরণ লিখুন');
      }
    });
  }

  function addTransaction(container, initialValue) {
    if (!container) return;
    var txList = container.querySelector('.tx-list');
    if (!txList) return;

    var txItem = document.createElement('div');
    txItem.className = 'tx-item';

    var headerEl = document.createElement('div');
    headerEl.className = 'tx-header';

    var titleEl = document.createElement('span');
    titleEl.className = 'tx-title';

    var removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-tx';
    removeBtn.innerHTML = '🗑 Remove';
    removeBtn.addEventListener('click', function() {
      removeTransaction(container, txItem);
    });

    headerEl.appendChild(titleEl);
    headerEl.appendChild(removeBtn);

    var textarea = document.createElement('textarea');
    textarea.rows = 2;
    textarea.value = initialValue || '';

    txItem.appendChild(headerEl);
    txItem.appendChild(textarea);
    txList.appendChild(txItem);

    renumberTransactions(container);
  }

  function removeTransaction(container, txItemEl) {
    if (!container || !txItemEl) return;
    var txList = container.querySelector('.tx-list');
    if (!txList) return;

    if (txList.querySelectorAll('.tx-item').length <= 1) {
      var textarea = txItemEl.querySelector('textarea');
      if (textarea) textarea.value = '';
      return;
    }

    txItemEl.remove();
    renumberTransactions(container);
  }

  function clearTransactions(container) {
    if (!container) return;
    var txList = container.querySelector('.tx-list');
    if (!txList) return;

    txList.innerHTML = '';
    addTransaction(container, '');
  }

  function getAllTransactions(container) {
    if (!container) return [];
    var txList = container.querySelector('.tx-list');
    if (!txList) return [];

    var textareas = txList.querySelectorAll('textarea');
    var result = [];
    textareas.forEach(function(ta) {
      var val = ta.value.trim();
      if (val) {
        result.push(val);
      }
    });
    return result;
  }

  function initMultiTxComponent(container) {
    if (!container) return;
    var addBtn = container.querySelector('.btn-add-tx');
    var clearBtn = container.querySelector('.btn-clear-tx');

    if (addBtn) {
      addBtn.addEventListener('click', function() {
        addTransaction(container, '');
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', function() {
        clearTransactions(container);
      });
    }

    clearTransactions(container);
  }

  // ==========================================
  // ৭. জার্নাল এন্ট্রি রেন্ডারিং ও হ্যান্ডলিং
  // ==========================================
  var journalTxContainer = document.getElementById('journalTxContainer');
  var journalResultEl = document.getElementById('journalResult');

  if (journalTxContainer) {
    initMultiTxComponent(journalTxContainer);
  }

  function parseSingleJournal(text) {
    var amt = extractAmount(text) || 0;
    for (var i = 0; i < JOURNAL_RULES.length; i++) {
      var rule = JOURNAL_RULES[i];
      var isMatched = rule.match ? rule.match(text) : hasWord(text, rule.keywords);
      if (isMatched) {
        return rule.build(text, amt);
      }
    }
    return null;
  }

  function renderMultipleJournals(results) {
    if (!journalResultEl) return;

    if (results.length === 0) {
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = 'আগে লেনদেনের বিবরণ লিখো।';
      return;
    }

    journalResultEl.hidden = false;
    journalResultEl.className = 'journal-result';
    journalResultEl.innerHTML = '';

    results.forEach(function(res, index) {
      var block = document.createElement('div');
      block.className = 'journal-entry-block';

      var head = document.createElement('div');
      head.className = 'journal-tx-head';
      head.textContent = 'Transaction ' + (index + 1) + ': ' + res.text;
      block.appendChild(head);

      if (!res.entry) {
        var unmatchedEl = document.createElement('p');
        unmatchedEl.className = 'journal-result unmatched';
        unmatchedEl.style.margin = '6px 0 0';
        unmatchedEl.textContent = 'দুঃখিত, এই লেনদেনটি চেনা যায়নি। অনুগ্রহ করে স্পষ্টভাবে "নগদে", "ধারে", "ক্রয়", "বিক্রয়", "প্রদান" বা "Cash", "Purchase", "Paid" শব্দ ব্যবহার করুন।';
        block.appendChild(unmatchedEl);
      } else {
        var entryContainer = document.createElement('div');
        entryContainer.className = 'journal-entry';

        var debitsHTML = res.entry.debits.map(function(d) {
          return '' +
            '<div class="journal-row journal-debit">' +
              '<span class="j-account">' + d.account + '</span>' +
              '<span class="j-dr">Dr.</span>' +
              '<span class="j-amt">৳ ' + fmt(d.amount) + '</span>' +
            '</div>';
        }).join('');

        var creditHTML = '' +
          '<div class="journal-row journal-credit">' +
            '<span class="j-account">' + res.entry.credit + '</span>' +
            '<span class="j-to">Cr.</span>' +
            '<span class="j-amt">৳ ' + fmt(res.entry.creditAmount) + '</span>' +
          '</div>';

        entryContainer.innerHTML = debitsHTML + creditHTML;

        var noteEl = document.createElement('p');
        noteEl.className = 'journal-note';
        noteEl.innerHTML = '<strong>Narration:</strong> ' + res.entry.narration;

        block.appendChild(entryContainer);
        block.appendChild(noteEl);
      }

      journalResultEl.appendChild(block);
    });
  }

  function runJournal() {
    var transactionsList = getAllTransactions(journalTxContainer);

    if (transactionsList.length === 0) {
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = 'আগে লেনদেনের বিবরণ লিখো।';
      return;
    }

    var results = transactionsList.map(function(text) {
      return {
        text: text,
        entry: parseSingleJournal(text)
      };
    });

    renderMultipleJournals(results);
  }

  var journalBtn = document.getElementById('journalBtn');
  var journalClearBtn = document.getElementById('journalClearBtn');

  if (journalBtn) {
    journalBtn.addEventListener('click', runJournal);
  }
  if (journalClearBtn) {
    journalClearBtn.addEventListener('click', function() {
      clearTransactions(journalTxContainer);
      if (journalResultEl) journalResultEl.hidden = true;
    });
  }

  var JOURNAL_EXAMPLES = [
    'Capital Tk.500000',
    'Cash purchase furniture Tk.100000',
    'Rent paid Tk.5000',
    'Service provided on cash Tk. 12,000.',
    'Service provided on account Tk. 3,500.',
    'Mr. Hafiz invested cash Tk. 500000 and building Tk. 200000 into the business.',
    'মবিনের নিকট হতে পণ্য ক্রয় ১০০০ টাকা',
    'করিমের নিকট পণ্য বিক্রয় ৩০০০ টাকা',
    'নগদে সেবা প্রদান ১২০০০ টাকা'
  ];

  var chipRow = document.getElementById('journalChips');
  if(chipRow){
    chipRow.innerHTML = '';
    JOURNAL_EXAMPLES.forEach(function(ex){
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = ex;
      chip.addEventListener('click', function(){
        addTransaction(journalTxContainer, ex);
      });
      chipRow.appendChild(chip);
    });
  }

  // ==========================================
  // ৮. ACCOUNTING EQUATION ENGINE (PERPETUAL INVENTORY SYSTEM & SERVICE REVENUE SUPPORT)
  // ==========================================

  var equationTxContainer = document.getElementById('equationTxContainer');
  var equationResultEl = document.getElementById('equationResult');

  if (equationTxContainer) {
    initMultiTxComponent(equationTxContainer);
  }

  // টেক্সট থেকে বিক্রয় মূল্য ও ক্রয় মূল্য (Cost) নিষ্কাশন ফাংশন
  function extractSaleAndCost(text) {
    var cleanText = bnToEnDigits(text).replace(/,/g, '');
    
    // প্যাটার্ন ১: "বিক্রয় ৮০০০, যার ক্রয়মূল্য ৬০০০" / "sold 8000 cost 6000"
    var costPattern = /(?:ক্রয়মূল্য|ক্রয় মূল্য|লাগত|cost|costing|cost price)\s*(?:Tk\.?|টাকা|৳)?\s*(\d+(?:\.\d+)?)/i;
    var matchCost = cleanText.match(costPattern);
    
    var costAmt = null;
    if (matchCost && matchCost[1]) {
      costAmt = parseFloat(matchCost[1]);
    } else {
      // বিকল্প রেজেক্স: "costing Tk. 6000" ইত্যাদি
      var revCostPattern = /(\d+(?:\.\d+)?)\s*(?:Tk\.?|টাকা|৳)?\s*(?:cost|costing|ক্রয়মূল্য)/i;
      var matchRevCost = cleanText.match(revCostPattern);
      if (matchRevCost && matchRevCost[1]) {
        costAmt = parseFloat(matchRevCost[1]);
      }
    }

    // বিক্রয় মূল্য নিষ্কাশন (Cost এর পরিমাণ বাদ দিয়ে প্রধান পরিমাণ ধরা)
    var textWithoutCost = cleanText;
    if (matchCost) textWithoutCost = textWithoutCost.replace(matchCost[0], '');
    
    var saleAmt = extractAmount(textWithoutCost);

    return {
      salePrice: saleAmt,
      costPrice: costAmt
    };
  }

  // একাধিক মূল্য পরিশোধ পদ্ধতি সহ ক্রয় মূল্য নিষ্কাশন (Mixed Purchase)
  function extractPurchaseBreakdown(text) {
    var cleanText = bnToEnDigits(text).replace(/,/g, '');
    
    var cashPattern = /(?:cash|নগদ|নগদে)\s*(?:Tk\.?|টাকা|৳)?\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:Tk\.?|টাকা|৳)?\s*(?:cash|নগদ|নগদে)/i;
    var creditPattern = /(?:account|credit|ধারে|বাকিতে)\s*(?:Tk\.?|টাকা|৳)?\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:Tk\.?|টাকা|৳)?\s*(?:account|credit|ধারে|বাকিতে)/i;

    var cashMatch = cleanText.match(cashPattern);
    var creditMatch = cleanText.match(creditPattern);

    var cashAmt = cashMatch ? parseFloat(cashMatch[1] || cashMatch[2]) : 0;
    var creditAmt = creditMatch ? parseFloat(creditMatch[1] || creditMatch[2]) : 0;

    var totalAmt = extractAmount(text) || 0;

    if (cashAmt > 0 && creditAmt > 0) {
      return { isMixed: true, cash: cashAmt, credit: creditAmt, total: cashAmt + creditAmt };
    }

    return { isMixed: false, total: totalAmt };
  }

  // Generalized Transaction Analysis Engine (Perpetual Inventory + Service Revenue)
  function analyzeTransaction(text) {
    var amount = extractAmount(text);
    var clean = text.toLowerCase();

    if (!amount && !hasWord(clean, ['sale', 'sales', 'sold', 'বিক্রয়', 'বিক্রি'])) return null;

    // 1. Service Revenue (সেবা প্রদান/আয়)
    var serviceKeywords = [
      'service', 'services', 'seba', 'সেবা', 'provided service', 'service provided',
      'service revenue', 'earned revenue', 'earned service', 'সেবা প্রদান', 'সেবা আয়'
    ];

    if (hasWord(clean, serviceKeywords)) {
      var isCollectionFromPrevious = hasWord(clean, ['previous', 'against', 'সাবেক', 'পূর্বের']) || 
                                     (hasWord(clean, ['customer', 'গ্রাহক']) && hasWord(clean, ['from', 'হতে', 'কাছ থেকে']));
      
      if (!isCollectionFromPrevious) {
        var isCreditService = hasWord(clean, ['credit', 'on account', 'account', 'ধারে', 'বাকিতে', 'অনাদায়ী', 'due']);
        if (hasWord(clean, ['cash', 'নগদ', 'নগদে'])) isCreditService = false;
        var isBankService = hasWord(clean, ['bank', 'cheque', 'ব্যাংক']);

        return {
          type: 'SERVICE_REVENUE',
          amount: amount,
          debitAccount: isCreditService ? 'Accounts Receivable' : (isBankService ? 'Bank' : 'Cash'),
          debitCategory: 'A',
          creditAccount: "Owner's Equity",
          creditCategory: 'OE',
          narration: 'Service provided'
        };
      }
    }

    // 2. Collection from Service Customer / Debtor (দেনাদার হতে আদায়)
    if ((hasWord(clean, ['debtor', 'debtors', 'accounts receivable', 'a/r', 'দেনাদার', 'দেনাদারের', 'গ্রাহক', 'প্রাপ্য', 'customer']) || extractPartyName(text).name) &&
        hasWord(clean, ['received', 'receive', 'collected', 'collection', 'আদায়', 'পাওয়া', 'প্রাপ্তি', 'পাওয়া গেল', 'from'])) {
      var isBankColl = hasWord(clean, ['bank', 'cheque', 'ব্যাংক']);
      return {
        type: 'COLLECTION_DEBTOR',
        amount: amount,
        debitAccount: isBankColl ? 'Bank' : 'Cash',
        debitCategory: 'A',
        creditAccount: 'Accounts Receivable',
        creditCategory: 'A',
        narration: 'Collected from debtor/customer'
      };
    }

    // 3. Payment to Creditor (পাওনাদারকে পরিশোধ)
    if ((hasWord(clean, ['creditor', 'creditors', 'accounts payable', 'a/p', 'পাওনাদার', 'পাওনাদারকে', 'সরবরাহকারী']) || extractPartyName(text).name) &&
        hasWord(clean, ['paid', 'pay', 'payment', 'পরিশোধ', 'প্রদান', 'দেনা পরিশোধ', 'পরিশোধ করা হলো', 'দেওয়া হলো'])) {
      var isBankPay = hasWord(clean, ['bank', 'cheque', 'ব্যাংক']);
      return {
        type: 'PAYMENT_CREDITOR',
        amount: amount,
        debitAccount: 'Accounts Payable',
        debitCategory: 'L',
        creditAccount: isBankPay ? 'Bank' : 'Cash',
        creditCategory: 'A',
        narration: 'Paid to creditor'
      };
    }

    // 4. Cash Deposited into Bank (ব্যাংকে নগদ জমা)
    if (hasWord(clean, ['bank', 'ব্যাংক', 'ব্যাংকে']) &&
        hasWord(clean, ['deposit', 'deposited', 'জমা', 'জমা দেওয়া', 'জমা দেওয়া হলো', 'খোলা হলো'])) {
      return {
        type: 'BANK_DEPOSIT',
        amount: amount,
        debitAccount: 'Bank',
        debitCategory: 'A',
        creditAccount: 'Cash',
        creditCategory: 'A',
        narration: 'Cash deposited into bank'
      };
    }

    // 5. Capital / Investment (মূলধন বিনিয়োগ)
    if (hasWord(clean, ['মূলধন', 'capital', 'invested', 'started business', 'বিনিয়োগ', 'ব্যবসা শুরু'])) {
      var isBankCap = hasWord(clean, ['bank', 'ব্যাংক', 'cheque']);
      return {
        type: 'CAPITAL',
        amount: amount,
        debitAccount: isBankCap ? 'Bank' : 'Cash',
        debitCategory: 'A',
        creditAccount: "Owner's Equity",
        creditCategory: 'OE',
        narration: 'Owner invested capital'
      };
    }

    // 6. Borrowed Loan / Notes Payable (ঋণ গ্রহণ)
    if (hasWord(clean, ['ঋণ', 'loan', 'borrowed', 'note', 'notes payable']) && !hasWord(clean, ['paid', 'repaid', 'পরিশোধ', 'শোধ'])) {
      var isNotes = hasWord(clean, ['note', 'notes payable', 'নোট']);
      var isBankLoanDep = hasWord(clean, ['bank', 'ব্যাংক']);
      return {
        type: 'LOAN',
        amount: amount,
        debitAccount: isBankLoanDep ? 'Cash' : 'Cash',
        debitCategory: 'A',
        creditAccount: isNotes ? 'Notes Payable' : 'Notes Payable',
        creditCategory: 'L',
        narration: 'Borrowed money / Loan'
      };
    }

    // 7. Sales Return (বিক্রয় ফেরত - Perpetual System)
    if (hasWord(clean, ['sales return', 'returned merchandise', 'customer returned', 'বিক্রয় ফেরত', 'ফেরত এলো', 'ফেরত এসেছে'])) {
      var sc = extractSaleAndCost(text);
      var isCreditReturn = hasWord(clean, ['credit', 'on account', 'ধারে', 'বাকিতে']) || extractSalePartyName(text) !== null;
      return {
        type: 'SALES_RETURN',
        salePrice: sc.salePrice || amount,
        costPrice: sc.costPrice || 0,
        settlement: isCreditReturn ? 'Accounts Receivable' : 'Cash',
        narration: 'Sales return recorded'
      };
    }

    // 8. Sales of Merchandise (পণ্য বিক্রয় - Perpetual Inventory System)
    if (hasWord(clean, ['sale', 'sales', 'sold', 'বিক্রয়', 'বিক্রি', 'goods sold', 'merchandise sold', 'product sold', 'পণ্য বিক্রয়'])) {
      var scData = extractSaleAndCost(text);
      var isCreditS = hasWord(clean, ['credit', 'on account', 'ধারে', 'বাকিতে', 'নিকট']) && !hasWord(clean, ['cash', 'নগদ', 'নগদে']);
      var isBankS = hasWord(clean, ['bank', 'cheque', 'ব্যাংক']);

      return {
        type: 'PERPETUAL_SALE',
        salePrice: scData.salePrice,
        costPrice: scData.costPrice,
        debitAccount: isCreditS ? 'Accounts Receivable' : (isBankS ? 'Bank' : 'Cash'),
        narration: 'Sold merchandise'
      };
    }

    // 9. Fixed Asset Purchase (আসবাবপত্র, যন্ত্রপাতি, ইত্যাদি)
    var assetType = null;
    if (hasWord(clean, ['furniture', 'আসবাবপত্র'])) assetType = 'Furniture';
    else if (hasWord(clean, ['machinery', 'machine', 'যন্ত্রপাতি', 'মেশিন'])) assetType = 'Equipment';
    else if (hasWord(clean, ['equipment', 'সরঞ্জাম'])) assetType = 'Equipment';
    else if (hasWord(clean, ['building', 'দালানকোঠা', 'ভবন'])) assetType = 'Building';
    else if (hasWord(clean, ['vehicle', 'delivery van', 'গাড়ি', 'ভ্যান'])) assetType = 'Vehicle';
    else if (hasWord(clean, ['supplies', 'সাপ্লাইজ'])) assetType = 'Supplies';
    else if (hasWord(clean, ['prepaid rent', 'অগ্রিম ভাড়া'])) assetType = 'Prepaid Rent';

    if (assetType) {
      var isCreditAsset = hasWord(clean, ['credit', 'on account', 'ধারে', 'বাকিতে']);
      if (hasWord(clean, ['cash', 'নগদ', 'নগদে'])) isCreditAsset = false;

      return {
        type: 'ASSET_PURCHASE',
        amount: amount,
        debitAccount: assetType,
        debitCategory: 'A',
        creditAccount: isCreditAsset ? 'Accounts Payable' : 'Cash',
        creditCategory: isCreditAsset ? 'L' : 'A',
        narration: assetType + ' purchased'
      };
    }

    // 10. Merchandise Purchase (পণ্য ক্রয় - Asset Transaction)
    if (hasWord(clean, ['merchandise', 'goods', 'panno', 'পণ্য', 'মাল', 'দ্রব্য', 'purchased merchandise', 'bought merchandise']) ||
        hasWord(clean, ['purchase', 'purchased', 'bought', 'ক্রয়'])) {
      
      var purchaseBreakdown = extractPurchaseBreakdown(text);
      var party = extractPartyName(text);
      var isCreditP = hasWord(clean, ['credit', 'on account', 'ধারে', 'বাকিতে']) || (!hasWord(clean, ['cash', 'নগদ']) && party.name !== null);

      if (purchaseBreakdown.isMixed) {
        return {
          type: 'MIXED_PURCHASE_MERCHANDISE',
          cashAmount: purchaseBreakdown.cash,
          creditAmount: purchaseBreakdown.credit,
          totalAmount: purchaseBreakdown.total,
          narration: 'Purchased merchandise (Cash & Credit)'
        };
      }

      return {
        type: 'PURCHASE_MERCHANDISE',
        amount: amount,
        debitAccount: 'Merchandise Inventory',
        debitCategory: 'A',
        creditAccount: isCreditP ? 'Accounts Payable' : 'Cash',
        creditCategory: isCreditP ? 'L' : 'A',
        narration: 'Purchased merchandise'
      };
    }

    // 11. Drawings (উত্তোলন)
    if (hasWord(clean, ['drawing', 'drawings', 'withdrew', 'withdrawn', 'personal use', 'উত্তোলন', 'ব্যক্তিগত'])) {
      var isBankDraw = hasWord(clean, ['bank', 'cheque', 'ব্যাংক']);
      return {
        type: 'DRAWINGS',
        amount: amount,
        debitAccount: "Owner's Equity",
        debitCategory: 'OE',
        creditAccount: isBankDraw ? 'Bank' : 'Cash',
        creditCategory: 'A',
        narration: 'Drawings for personal use'
      };
    }

    // 12. Expenses (খরচ প্রদান)
    if (hasWord(clean, ['rent', 'salary', 'salaries', 'wages', 'electricity', 'utility', 'utilities', 'transport', 'advertising', 'insurance', 'office expense', 'ভাড়া', 'বেতন', 'মজুরি', 'বিদ্যুৎ', 'বিজ্ঞাপন', 'খরচ', 'প্রদান', 'পরিশোধ'])) {
      var isCreditExp = hasWord(clean, ['credit', 'on account', 'ধারে', 'বাকিতে', 'incurred on account']);
      var isBankExp = hasWord(clean, ['bank', 'cheque', 'ব্যাংক']);

      return {
        type: 'EXPENSE',
        amount: amount,
        debitAccount: "Owner's Equity",
        debitCategory: 'OE',
        creditAccount: isCreditExp ? 'Accounts Payable' : (isBankExp ? 'Bank' : 'Cash'),
        creditCategory: isCreditExp ? 'L' : 'A',
        narration: 'Expense incurred/paid'
      };
    }

    return null;
  }

  function calculateTransactionEffect(text) {
    var analyzed = analyzeTransaction(text);
    if (!analyzed) return null;

    var effects = [];

    if (analyzed.type === 'SERVICE_REVENUE') {
      effects.push({ category: 'A', accountName: analyzed.debitAccount, amount: analyzed.amount });
      effects.push({ category: 'OE', accountName: "Owner's Equity", amount: analyzed.amount });
    }
    else if (analyzed.type === 'CAPITAL') {
      effects.push({ category: 'A', accountName: analyzed.debitAccount, amount: analyzed.amount });
      effects.push({ category: 'OE', accountName: "Owner's Equity", amount: analyzed.amount });
    } 
    else if (analyzed.type === 'LOAN') {
      effects.push({ category: 'A', accountName: analyzed.debitAccount, amount: analyzed.amount });
      effects.push({ category: 'L', accountName: analyzed.creditAccount, amount: analyzed.amount });
    } 
    else if (analyzed.type === 'PURCHASE_MERCHANDISE') {
      effects.push({ category: 'A', accountName: 'Merchandise Inventory', amount: analyzed.amount });
      if (analyzed.creditCategory === 'L') {
        effects.push({ category: 'L', accountName: 'Accounts Payable', amount: analyzed.amount });
      } else {
        effects.push({ category: 'A', accountName: 'Cash', amount: -analyzed.amount });
      }
    }
    else if (analyzed.type === 'MIXED_PURCHASE_MERCHANDISE') {
      effects.push({ category: 'A', accountName: 'Merchandise Inventory', amount: analyzed.totalAmount });
      effects.push({ category: 'A', accountName: 'Cash', amount: -analyzed.cashAmount });
      effects.push({ category: 'L', accountName: 'Accounts Payable', amount: analyzed.creditAmount });
    }
    else if (analyzed.type === 'ASSET_PURCHASE') {
      effects.push({ category: 'A', accountName: analyzed.debitAccount, amount: analyzed.amount });
      if (analyzed.creditCategory === 'L') {
        effects.push({ category: 'L', accountName: 'Accounts Payable', amount: analyzed.amount });
      } else {
        effects.push({ category: 'A', accountName: 'Cash', amount: -analyzed.amount });
      }
    } 
    else if (analyzed.type === 'PERPETUAL_SALE') {
      var saleVal = analyzed.salePrice || 0;
      var costVal = analyzed.costPrice;

      // Selling Price effect
      effects.push({ category: 'A', accountName: analyzed.debitAccount, amount: saleVal });

      if (costVal !== null && costVal !== undefined) {
        // Perpetual Inventory Cost & Margin effect
        effects.push({ category: 'A', accountName: 'Merchandise Inventory', amount: -costVal });
        var profitMargin = saleVal - costVal;
        effects.push({ category: 'OE', accountName: "Owner's Equity", amount: profitMargin });
      } else {
        // Cost is missing
        effects.push({ category: 'OE', accountName: "Owner's Equity", amount: saleVal });
      }
    }
    else if (analyzed.type === 'SALES_RETURN') {
      var retSale = analyzed.salePrice || 0;
      var retCost = analyzed.costPrice || 0;

      effects.push({ category: 'A', accountName: analyzed.settlement, amount: -retSale });
      if (retCost > 0) {
        effects.push({ category: 'A', accountName: 'Merchandise Inventory', amount: retCost });
        effects.push({ category: 'OE', accountName: "Owner's Equity", amount: -(retSale - retCost) });
      } else {
        effects.push({ category: 'OE', accountName: "Owner's Equity", amount: -retSale });
      }
    }
    else if (analyzed.type === 'PAYMENT_CREDITOR') {
      effects.push({ category: 'L', accountName: 'Accounts Payable', amount: -analyzed.amount });
      effects.push({ category: 'A', accountName: analyzed.creditAccount, amount: -analyzed.amount });
    } 
    else if (analyzed.type === 'COLLECTION_DEBTOR') {
      effects.push({ category: 'A', accountName: analyzed.debitAccount, amount: analyzed.amount });
      effects.push({ category: 'A', accountName: 'Accounts Receivable', amount: -analyzed.amount });
    } 
    else if (analyzed.type === 'BANK_DEPOSIT') {
      effects.push({ category: 'A', accountName: 'Bank', amount: analyzed.amount });
      effects.push({ category: 'A', accountName: 'Cash', amount: -analyzed.amount });
    } 
    else if (analyzed.type === 'DRAWINGS') {
      effects.push({ category: 'A', accountName: analyzed.creditAccount, amount: -analyzed.amount });
      effects.push({ category: 'OE', accountName: "Owner's Equity", amount: -analyzed.amount });
    } 
    else if (analyzed.type === 'EXPENSE') {
      if (analyzed.creditCategory === 'L') {
        effects.push({ category: 'L', accountName: 'Accounts Payable', amount: analyzed.amount });
      } else {
        effects.push({ category: 'A', accountName: analyzed.creditAccount, amount: -analyzed.amount });
      }
      effects.push({ category: 'OE', accountName: "Owner's Equity", amount: -analyzed.amount });
    }

    return {
      text: text,
      effects: effects,
      narration: analyzed.narration,
      missingCost: (analyzed.type === 'PERPETUAL_SALE' && (analyzed.costPrice === null || analyzed.costPrice === undefined))
    };
  }

  // Account Header Normalization map
  function normalizeAccountName(acc) {
    var lower = acc.toLowerCase();
    if (lower === 'cash' || lower === 'নগদ') return 'Cash';
    if (lower === 'bank' || lower === 'ব্যাংক') return 'Bank';
    if (lower.includes('receivable') || lower === 'a/r' || lower === 'debtors' || lower === 'দেনাদার') return 'Accounts Receivable';
    if (lower.includes('inventory') || lower.includes('merchandise') || lower === 'পণ্য') return 'Merchandise Inventory';
    if (lower.includes('payable') || lower === 'a/p' || lower === 'creditors' || lower === 'পাওনাদার') return 'Accounts Payable';
    if (lower.includes('note') || lower.includes('n/p') || lower.includes('loan') || lower === 'ঋণ') return 'Notes Payable';
    if (lower.includes('equity') || lower.includes('capital') || lower === 'মূলধন') return "Owner's Equity";
    return acc;
  }

  function solveAccountingEquation() {
    var rawTxList = getAllTransactions(equationTxContainer);

    if (rawTxList.length === 0) {
      if (equationResultEl) {
        equationResultEl.hidden = false;
        equationResultEl.innerHTML = '<div class="eq-errors"><p>⚠️ অনুগ্রহ করে প্রথমে লেনদেনের বিবরণ যুক্ত করুন।</p></div>';
      }
      return;
    }

    var parsedTxList = [];
    var unparsedTxList = [];
    var assetColsMap = {};
    var liabColsMap = {};
    var oeColsMap = { "Owner's Equity": true };

    rawTxList.forEach(function(txText, index) {
      var effectObj = calculateTransactionEffect(txText);
      if (!effectObj) {
        unparsedTxList.push({ index: index + 1, text: txText });
      } else {
        effectObj.txIndex = index + 1;
        parsedTxList.push(effectObj);

        effectObj.effects.forEach(function(eff) {
          var normName = normalizeAccountName(eff.accountName);
          eff.accountName = normName;
          if (eff.category === 'A') assetColsMap[normName] = true;
          if (eff.category === 'L') liabColsMap[normName] = true;
          if (eff.category === 'OE') oeColsMap[normName] = true;
        });
      }
    });

    var assetCols = Object.keys(assetColsMap);
    var liabCols = Object.keys(liabColsMap);
    var oeCols = Object.keys(oeColsMap);

    if (assetCols.length === 0) assetCols.push('Cash');

    renderEquationResults(parsedTxList, unparsedTxList, assetCols, liabCols, oeCols);
  }

  function renderEquationResults(parsedTxList, unparsedTxList, assetCols, liabCols, oeCols) {
    if (!equationResultEl) return;
    equationResultEl.hidden = false;
    equationResultEl.innerHTML = '';

    if (unparsedTxList.length > 0) {
      var errDiv = document.createElement('div');
      errDiv.className = 'eq-errors';
      var errHTML = '<strong>⚠️ Some transactions could not be interpreted:</strong><ul>';
      unparsedTxList.forEach(function(u) {
        errHTML += '<li>Transaction ' + u.index + ' could not be interpreted: "' + u.text + '"</li>';
      });
      errHTML += '</ul>';
      errDiv.innerHTML = errHTML;
      equationResultEl.appendChild(errDiv);
    }

    if (parsedTxList.length === 0) {
      return;
    }

    var tableWrap = document.createElement('div');
    tableWrap.className = 'eq-table-wrapper';

    var table = document.createElement('table');
    table.className = 'eq-table';

    var thead = document.createElement('thead');
    var trHead1 = document.createElement('tr');

    trHead1.innerHTML = '' +
      '<th rowspan="2">#</th>' +
      '<th rowspan="2">বিবরণ / Transaction</th>' +
      '<th colspan="' + assetCols.length + '" class="eq-th-category eq-th-asset">Assets (A)</th>' +
      '<th class="eq-th-symbol">=</th>' +
      '<th colspan="' + (liabCols.length || 1) + '" class="eq-th-category eq-th-liab">Liabilities (L)</th>' +
      '<th class="eq-th-symbol">+</th>' +
      '<th colspan="' + oeCols.length + '" class="eq-th-category eq-th-eq">Owner\'s Equity (OE)</th>' +
      '<th rowspan="2">Remarks</th>';

    var trHead2 = document.createElement('tr');
    var subColsHTML = '';

    assetCols.forEach(function(c) { subColsHTML += '<th class="eq-th-asset">' + c + '</th>'; });
    subColsHTML += '<th class="eq-th-symbol">=</th>';

    if (liabCols.length === 0) {
      subColsHTML += '<th class="eq-th-liab">—</th>';
    } else {
      liabCols.forEach(function(c) { subColsHTML += '<th class="eq-th-liab">' + c + '</th>'; });
    }

    subColsHTML += '<th class="eq-th-symbol">+</th>';
    oeCols.forEach(function(c) { subColsHTML += '<th class="eq-th-eq">' + c + '</th>'; });

    trHead2.innerHTML = subColsHTML;
    thead.appendChild(trHead1);
    thead.appendChild(trHead2);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');

    var runningBalances = {};
    assetCols.forEach(function(c) { runningBalances[c] = 0; });
    liabCols.forEach(function(c) { runningBalances[c] = 0; });
    oeCols.forEach(function(c) { runningBalances[c] = 0; });

    parsedTxList.forEach(function(tx) {
      var trTx = document.createElement('tr');
      var rowDelta = {};

      tx.effects.forEach(function(eff) {
        var key = eff.accountName;
        if (eff.category === 'OE' && !runningBalances.hasOwnProperty(key)) {
          key = oeCols[0];
        }
        rowDelta[key] = (rowDelta[key] || 0) + eff.amount;
      });

      var txCellsHTML = '<td>T' + tx.txIndex + '</td><td class="eq-tx-desc">' + tx.text + '</td>';

      assetCols.forEach(function(c) {
        var val = rowDelta[c];
        if (val !== undefined && val !== 0) {
          txCellsHTML += '<td>' + (val > 0 ? '+' : '') + fmt(val) + '</td>';
          runningBalances[c] += val;
        } else {
          txCellsHTML += '<td>-</td>';
        }
      });

      txCellsHTML += '<td class="eq-th-symbol">=</td>';

      if (liabCols.length === 0) {
        txCellsHTML += '<td>-</td>';
      } else {
        liabCols.forEach(function(c) {
          var val = rowDelta[c];
          if (val !== undefined && val !== 0) {
            txCellsHTML += '<td>' + (val > 0 ? '+' : '') + fmt(val) + '</td>';
            runningBalances[c] += val;
          } else {
            txCellsHTML += '<td>-</td>';
          }
        });
      }

      txCellsHTML += '<td class="eq-th-symbol">+</td>';

      oeCols.forEach(function(c) {
        var val = rowDelta[c];
        if (val !== undefined && val !== 0) {
          txCellsHTML += '<td>' + (val > 0 ? '+' : '') + fmt(val) + '</td>';
          runningBalances[c] += val;
        } else {
          txCellsHTML += '<td>-</td>';
        }
      });

      var remarkText = tx.narration || '';
      if (tx.missingCost) {
        remarkText += ' (Cost Info Missing)';
      }

      txCellsHTML += '<td>' + remarkText + '</td>';
      trTx.innerHTML = txCellsHTML;
      tbody.appendChild(trTx);

      // Cumulative Balance Row
      var trBal = document.createElement('tr');
      trBal.className = 'eq-bal-row';
      var balCellsHTML = '<td colspan="2" class="eq-bal-label">Balance:</td>';

      assetCols.forEach(function(c) {
        balCellsHTML += '<td>' + fmt(runningBalances[c]) + '</td>';
      });

      balCellsHTML += '<td class="eq-th-symbol">=</td>';

      if (liabCols.length === 0) {
        balCellsHTML += '<td>0</td>';
      } else {
        liabCols.forEach(function(c) {
          balCellsHTML += '<td>' + fmt(runningBalances[c]) + '</td>';
        });
      }

      balCellsHTML += '<td class="eq-th-symbol">+</td>';

      oeCols.forEach(function(c) {
        balCellsHTML += '<td>' + fmt(runningBalances[c]) + '</td>';
      });

      balCellsHTML += '<td></td>';
      trBal.innerHTML = balCellsHTML;
      tbody.appendChild(trBal);
    });

    // Final Total Row
    var trTotal = document.createElement('tr');
    trTotal.className = 'eq-total-row';
    var totalCellsHTML = '<td colspan="2">Total</td>';

    var totalAssets = 0;
    assetCols.forEach(function(c) {
      totalAssets += runningBalances[c];
      totalCellsHTML += '<td>৳ ' + fmt(runningBalances[c]) + '</td>';
    });

    totalCellsHTML += '<td class="eq-th-symbol">=</td>';

    var totalLiabilities = 0;
    if (liabCols.length === 0) {
      totalCellsHTML += '<td>৳ 0</td>';
    } else {
      liabCols.forEach(function(c) {
        totalLiabilities += runningBalances[c];
        totalCellsHTML += '<td>৳ ' + fmt(runningBalances[c]) + '</td>';
      });
    }

    totalCellsHTML += '<td class="eq-th-symbol">+</td>';

    var totalEquity = 0;
    oeCols.forEach(function(c) {
      totalEquity += runningBalances[c];
      totalCellsHTML += '<td>৳ ' + fmt(runningBalances[c]) + '</td>';
    });

    totalCellsHTML += '<td></td>';
    trTotal.innerHTML = totalCellsHTML;
    tbody.appendChild(trTotal);

    table.appendChild(tbody);
    tableWrap.appendChild(table);
    equationResultEl.appendChild(tableWrap);

    var isBalanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01;
    var diff = totalAssets - (totalLiabilities + totalEquity);

    var summaryCard = document.createElement('div');
    summaryCard.className = 'eq-summary-card';

    var banner = document.createElement('div');
    if (isBalanced) {
      banner.className = 'result-banner ok';
      banner.textContent = '✓ Accounting Equation Balanced (Assets = Liabilities + Owner\'s Equity)';
    } else {
      banner.className = 'result-banner bad';
      banner.textContent = '⚠ Accounting Equation Not Balanced! Difference: ৳ ' + fmt(Math.abs(diff));
    }

    var metricsDiv = document.createElement('div');
    metricsDiv.className = 'eq-summary-metrics';
    metricsDiv.innerHTML = '' +
      '<div class="eq-metric">Total Assets: <strong>৳ ' + fmt(totalAssets) + '</strong></div>' +
      '<div class="eq-metric">Total Liabilities: <strong>৳ ' + fmt(totalLiabilities) + '</strong></div>' +
      '<div class="eq-metric">Total Owner\'s Equity: <strong>৳ ' + fmt(totalEquity) + '</strong></div>';

    summaryCard.appendChild(banner);
    summaryCard.appendChild(metricsDiv);
    equationResultEl.appendChild(summaryCard);
  }

  var equationSolveBtn = document.getElementById('equationSolveBtn');
  var equationClearAllBtn = document.getElementById('equationClearAllBtn');

  if (equationSolveBtn) {
    equationSolveBtn.addEventListener('click', solveAccountingEquation);
  }

  if (equationClearAllBtn) {
    equationClearAllBtn.addEventListener('click', function() {
      clearTransactions(equationTxContainer);
      if (equationResultEl) equationResultEl.hidden = true;
    });
  }

  // ==========================================
  // ৯. গ্লোবাল ইভেন্ট ও নেভিগেশন মডিউল
  // ==========================================
  var historyToggleBtn = document.getElementById('historyToggle');
  if(historyToggleBtn){
    historyToggleBtn.addEventListener('click', function(){
      var expanded = historyToggleBtn.getAttribute('aria-expanded') === 'true';
      historyToggleBtn.setAttribute('aria-expanded', String(!expanded));
      historyListEl.hidden = expanded;
    });
  }

  var navButtons = document.querySelectorAll('.nav-item[data-tool]');
  var panels = document.querySelectorAll('.tool-panel[data-panel]');
  var sidebar = document.getElementById('sidebar');
  var sidebarOverlay = document.getElementById('sidebarOverlay');
  var hamburgerBtn = document.getElementById('hamburgerBtn');
  var closeSidebarBtn = document.getElementById('closeSidebarBtn');

  function openSidebar() {
    sidebar.classList.add('open');
    sidebarOverlay.classList.add('active');
  }

  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('active');
  }

  function switchModule(targetTool) {
    navButtons.forEach(function(b){ 
      if(b.getAttribute('data-tool') === targetTool) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });

    panels.forEach(function(p){
      p.hidden = (p.getAttribute('data-panel') !== targetTool);
    });

    closeSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if(hamburgerBtn) hamburgerBtn.addEventListener('click', openSidebar);
  if(closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeSidebar);
  if(sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);

  navButtons.forEach(function(btn){
    btn.addEventListener('click', function(){
      var target = btn.getAttribute('data-tool');
      if(target) switchModule(target);
    });
  });

  var dashCards = document.querySelectorAll('.dash-card[data-switch]');
  dashCards.forEach(function(card){
    card.addEventListener('click', function(){
      var target = card.getAttribute('data-switch');
      if(target) switchModule(target);
    });
  });

  var calcBtn = document.getElementById('calcBtn');
  var clearBtn = document.getElementById('clearBtn');
  if(calcBtn){
    calcBtn.addEventListener('click', function(){
      TOOLS.equation.calculate();
    });
  }
  if(clearBtn){
    clearBtn.addEventListener('click', function(){
      TOOLS.equation.clear();
    });
  }

  ['assets','liabilities','equity'].forEach(function(id){
    var el = document.getElementById(id);
    if(el){
      el.addEventListener('keydown', function(ev){
        if(ev.key === 'Enter'){ TOOLS.equation.calculate(); }
      });
    }
  });

})();