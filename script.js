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
    var bn = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
    return str.replace(/[০-৯]/g, function(w){
      return bn.indexOf(w);
    });
  }

  // টেক্সট থেকে প্রথম যেকোনো সংখ্যা (টাকা) বের করা
  function extractAmount(str){
    var cleaned = bnToEnDigits(str).replace(/,/g, '');
    var match = cleaned.match(/\d+(\.\d+)?/);
    return match ? parseFloat(match[0]) : null;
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
  // ৪. হিসাব সমীকরণ মডিউল (Accounting Equation)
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
        var v = el.value.trim();
        return v === '' ? null : parseFloat(bnToEnDigits(v));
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
        this.els.assets.value = '';
        this.els.liabilities.value = '';
        this.els.equity.value = '';
        this.banner.hidden = true;
        this.clearSolvedStyle();
        setScale(0);
      }
    }
  };

  // ==========================================
  // ৫. ডিকশনারি ও রুল ইঞ্জিন (Journal Entry Engine)
  // ==========================================

  // বাংলা ও ইংরেজি শব্দকোষ (Dictionary mapping)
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

  // ৫০+ অ্যাকাউন্টিং লেনদেন রুলসেট (HSC, BBA, BBS Support)
  var JOURNAL_RULES = [
    // ১. ক্যাপিটাল / মূলধন
    {
      keywords: ['মূলধন', 'ক্যাপিটাল', 'capital', 'invested', 'started business', 'বিনিয়োগ', 'ব্যবসা শুরু'],
      build: function(text){
        var m = getMode(text);
        var dr = m.key === 'bank' ? m.name : 'নগদ হিসাব (Cash A/C)';
        return { debit: dr, credit: 'মূলধন হিসাব (Capital A/C)', note: 'Being capital invested in business.', narration: '(Being capital invested into the business.)' };
      }
    },
    // ২. উত্তোলন / Drawings
    {
      keywords: ['উত্তোলন', 'drawing', 'drawings', 'withdrew', 'personal use', 'ব্যক্তিগত'],
      build: function(text){
        var m = getMode(text);
        var cr = m.key === 'bank' ? m.name : 'নগদ হিসাব (Cash A/C)';
        return { debit: 'উত্তোলন হিসাব (Drawings A/C)', credit: cr, note: 'Being cash/bank withdrawn for personal use.', narration: '(Being cash withdrawn for personal use.)' };
      }
    },
    // ৩. পণ্য ক্রয় / Purchase
    {
      keywords: ['পণ্য ক্রয়', 'ক্রয়', 'purchase', 'purchased goods', 'bought goods'],
      build: function(text){
        if(hasWord(text, DICT.return)){
          var dr = hasWord(text, DICT.credit) ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : 'নগদ হিসাব (Cash A/C)';
          return { debit: dr, credit: 'ক্রয় ফেরত হিসাব (Purchase Return A/C)', note: 'Being goods returned to supplier.', narration: '(Being goods returned to supplier.)' };
        }
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return { debit: 'ক্রয় হিসাব (Purchase A/C)', credit: cr, note: 'Being goods purchased.', narration: '(Being goods purchased.)' };
      }
    },
    // ৪. পণ্য বিক্রয় / Sales
    {
      keywords: ['পণ্য বিক্রয়', 'বিক্রয়', 'sale', 'sales', 'sold goods'],
      build: function(text){
        if(hasWord(text, DICT.return)){
          var cr = hasWord(text, DICT.credit) ? 'দেনাদার হিসাব (Accounts Receivable A/C)' : 'নগদ হিসাব (Cash A/C)';
          return { debit: 'বিক্রয় ফেরত হিসাব (Sales Return A/C)', credit: cr, note: 'Being goods returned by customer.', narration: '(Being goods returned by customer.)' };
        }
        var m = getMode(text);
        var dr = m.key === 'credit' ? 'দেনাদার হিসাব (Accounts Receivable A/C)' : m.name;
        return { debit: dr, credit: 'বিক্রয় হিসাব (Sales A/C)', note: 'Being goods sold.', narration: '(Being goods sold.)' };
      }
    },
    // ৫. আসবাবপত্র / Furniture
    {
      keywords: ['আসবাবপত্র', 'furniture'],
      build: function(text){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return { debit: 'আসবাবপত্র হিসাব (Furniture A/C)', credit: cr, note: 'Being furniture purchased.', narration: '(Being furniture purchased.)' };
      }
    },
    // ৬. যন্ত্রপাতি / Equipment / Machinery
    {
      keywords: ['যন্ত্রপাতি', 'কম্পিউটার', 'equipment', 'machinery', 'computer'],
      build: function(text){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return { debit: 'যন্ত্রপাতি হিসাব (Equipment A/C)', credit: cr, note: 'Being equipment purchased.', narration: '(Being equipment purchased.)' };
      }
    },
    // ৭. জমি / দালানকোঠা / Land / Building
    {
      keywords: ['জমি', 'দালানকোঠা', 'ভবন', 'land', 'building'],
      build: function(text){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return { debit: 'জমি ও দালানকোঠা হিসাব (Land & Building A/C)', credit: cr, note: 'Being land/building acquired.', narration: '(Being land/building acquired.)' };
      }
    },
    // ৮. সাপ্লাইজ / Supplies
    {
      keywords: ['সাপ্লাইজ', 'supplies'],
      build: function(text){
        var m = getMode(text);
        var cr = m.key === 'credit' ? 'পাওনাদার হিসাব (Accounts Payable A/C)' : m.name;
        return { debit: 'সাপ্লাইজ হিসাব (Supplies A/C)', credit: cr, note: 'Being supplies purchased.', narration: '(Being supplies purchased.)' };
      }
    },
    // ৯. ব্যাংকে জমা ও উত্তোলন / Bank transactions
    {
      keywords: ['ব্যাংকে জমা', 'deposited into bank', 'opened bank account', 'ব্যাংক অ্যাকাউন্ট'],
      build: function(){
        return { debit: 'ব্যাংক হিসাব (Bank A/C)', credit: 'নগদ হিসাব (Cash A/C)', note: 'Being cash deposited into bank.', narration: '(Being cash deposited into bank.)' };
      }
    },
    {
      keywords: ['ব্যাংক হতে উত্তোলন', 'withdrew from bank', 'withdrawn from bank'],
      build: function(text){
        if(hasWord(text, DICT.advance) || hasWord(text, ['ব্যক্তিগত', 'personal'])){
          return { debit: 'উত্তোলন হিসাব (Drawings A/C)', credit: 'ব্যাংক হিসাব (Bank A/C)', note: 'Being money withdrawn from bank for personal use.', narration: '(Being money withdrawn from bank for personal use.)' };
        }
        return { debit: 'নগদ হিসাব (Cash A/C)', credit: 'ব্যাংক হিসাব (Bank A/C)', note: 'Being cash withdrawn from bank for office use.', narration: '(Being cash withdrawn from bank for office use.)' };
      }
    },
    // ১০. ঋণগ্রহণ ও পরিশোধ / Loan
    {
      keywords: ['ঋণ', 'loan', 'borrowed'],
      build: function(text){
        var m = getMode(text);
        if(hasWord(text, DICT.paid) || hasWord(text, ['শোধ', 'পরিশোধ', 'repaid'])){
          return { debit: 'ঋণ হিসাব (Loan A/C)', credit: m.name, note: 'Being loan repaid.', narration: '(Being loan repaid.)' };
        }
        return { debit: m.name, credit: 'ঋণ হিসাব (Loan A/C)', note: 'Being loan taken.', narration: '(Being loan taken.)' };
      }
    },
    // ১১. দেনাদার হতে প্রাপ্তি / Collection from Debtors
    {
      keywords: ['দেনাদার', 'গ্রাহক', 'debtor', 'debtors', 'accounts receivable', 'customer'],
      build: function(text){
        var m = getMode(text);
        return { debit: m.name, credit: 'দেনাদার হিসাব (Accounts Receivable A/C)', note: 'Being amount received from customer.', narration: '(Being collection from accounts receivable.)' };
      }
    },
    // ১২. পাওনাদারকে পরিশোধ / Payment to Creditors
    {
      keywords: ['পাওনাদার', 'সরবরাহকারী', 'creditor', 'creditors', 'accounts payable', 'supplier'],
      build: function(text){
        var m = getMode(text);
        return { debit: 'পাওনাদার হিসাব (Accounts Payable A/C)', credit: m.name, note: 'Being payment made to supplier.', narration: '(Being payment made to accounts payable.)' };
      }
    },
    // ১৩. কুঋণ ও অনাদায়ী দেনা / Bad Debts
    {
      keywords: ['কুঋণ', 'অনাদায়ী দেনা', 'bad debt', 'bad debts', 'uncollectible'],
      build: function(){
        return { debit: 'কুঋণ খরচ হিসাব (Bad Debts Expense A/C)', credit: 'দেনাদার হিসাব (Accounts Receivable A/C)', note: 'Being bad debt written off.', narration: '(Being bad debt written off.)' };
      }
    },
    // ১৪. অবচয় / Depreciation
    {
      keywords: ['অবচয়', 'depreciation'],
      build: function(){
        return { debit: 'অবচয় খরচ হিসাব (Depreciation Expense A/C)', credit: 'পুঞ্জীভূত অবচয় হিসাব (Accumulated Depreciation A/C)', note: 'Being depreciation recorded.', narration: '(Being depreciation expense recorded.)' };
      }
    },
    // ১৫. বীমা / Insurance
    {
      keywords: ['বীমা', 'বিমা', 'insurance'],
      build: function(text){
        var m = getMode(text);
        if(hasWord(text, DICT.advance)){
          return { debit: 'অগ্রিম বীমা হিসাব (Prepaid Insurance A/C)', credit: m.name, note: 'Being prepaid insurance paid.', narration: '(Being prepaid insurance paid.)' };
        }
        return { debit: 'বীমা খরচ হিসাব (Insurance Expense A/C)', credit: m.name, note: 'Being insurance paid.', narration: '(Being insurance expense paid.)' };
      }
    },
    // ১৬. সেবা আয় / Service Revenue
    {
      keywords: ['সেবা আয়', 'সেবা প্রদান', 'service fee', 'service revenue', 'provided service', 'rendered service'],
      build: function(text){
        var m = getMode(text);
        var dr = hasWord(text, DICT.credit) ? 'দেনাদার হিসাব (Accounts Receivable A/C)' : m.name;
        if(hasWord(text, DICT.advance)){
          return { debit: m.name, credit: 'অনুপার্জিত সেবা আয় হিসাব (Unearned Revenue A/C)', note: 'Being unearned revenue received in advance.', narration: '(Being revenue received in advance.)' };
        }
        return { debit: dr, credit: 'সেবা আয় হিসাব (Service Revenue A/C)', note: 'Being service rendered.', narration: '(Being service rendered for fee.)' };
      }
    },
    // ১৭. সাধারণ খরচসমূহ (Expenses: Salary, Rent, Wage, Utility, Ad, Freight, Stationery, Interest, Commission, Dividend, Tax)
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
      build: function(text){
        var m = getMode(text);
        var isReceived = hasWord(text, DICT.received) || hasWord(text, ['আয়', 'earning', 'earned']);
        
        // খরচের নাম নির্ধারণ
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
        else if(hasWord(text, ['মেরামত', 'repair', 'repairs', 'maintenance'])) expName = 'মেরামত খরচ হিসাব (Repairs Expense A/C)';
        else if(hasWord(text, ['কর', 'tax', 'taxes'])) expName = 'কর খরচ হিসাব (Tax Expense A/C)';

        if(isReceived){
          return { debit: m.name, credit: expName, note: 'Being income received.', narration: '(Being income received.)' };
        }

        // বকেয়া/অনাদায়ী বা অগ্রিম হ্যান্ডলিং
        if(hasWord(text, DICT.outstanding)){
          return { debit: expName, credit: 'বকেয়া খরচ হিসাব (Accrued Expense Payable A/C)', note: 'Being expense accrued but unpaid.', narration: '(Being expense accrued but unpaid.)' };
        }
        if(hasWord(text, DICT.advance)){
          return { debit: 'অগ্রিম খরচ হিসাব (Prepaid Expense A/C)', credit: m.name, note: 'Being expense paid in advance.', narration: '(Being expense paid in advance.)' };
        }

        return { debit: expName, credit: m.name, note: 'Being expense paid.', narration: '(Being expense paid.)' };
      }
    }
  ];

  // ==========================================
  // ৬. জার্নাল এন্ট্রি রেন্ডারিং ও হ্যান্ডলিং
  // ==========================================
  var journalTextEl = document.getElementById('journalText');
  var journalAmountEl = document.getElementById('journalAmount');
  var journalResultEl = document.getElementById('journalResult');

  function renderJournal(entry, amount){
    if(!entry){
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = 'দুঃখিত, এই লেনদেনটি চেনা যায়নি। অনুগ্রহ করে স্পষ্টভাবে "নগদে", "ধারে", "ক্রয়", "বিক্রয়", "প্রদান" বা "Cash", "Purchase", "Paid" শব্দ ব্যবহার করুন।';
      return;
    }
    journalResultEl.hidden = false;
    journalResultEl.className = 'journal-result';
    journalResultEl.innerHTML =
      '<div class="journal-entry">' +
        '<div class="journal-row journal-debit">' +
          '<span class="j-account">' + entry.debit + '</span>' +
          '<span class="j-dr">Dr.</span>' +
          '<span class="j-amt">৳ ' + fmt(amount) + '</span>' +
        '</div>' +
        '<div class="journal-row journal-credit">' +
          '<span class="j-to">Cr.</span>' +
          '<span class="j-account">' + entry.credit + '</span>' +
          '<span class="j-amt">৳ ' + fmt(amount) + '</span>' +
        '</div>' +
      '</div>' +
      '<p class="journal-note"><strong>Narration:</strong> ' + entry.narration + '</p>';
  }

  function runJournal(){
    var text = journalTextEl.value.trim();
    var amtInput = parseFloat(bnToEnDigits(journalAmountEl.value));
    
    if(!text){
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = 'আগে লেনদেনের বিবরণ লিখো।';
      return;
    }

    // বিবরণী থেকে টাকা অটো-পার্স করা, না থাকলে ইনপুট বক্সের মান নেওয়া
    var extracted = extractAmount(text);
    var amt = !isNaN(amtInput) && amtInput > 0 ? amtInput : (extracted || 0);

    var entry = null;
    for(var i = 0; i < JOURNAL_RULES.length; i++){
      if(hasWord(text, JOURNAL_RULES[i].keywords)){
        entry = JOURNAL_RULES[i].build(text);
        break;
      }
    }

    renderJournal(entry, amt);
  }

  // ইভেন্ট লিসেনার সেটআপ
  var journalBtn = document.getElementById('journalBtn');
  var journalClearBtn = document.getElementById('journalClearBtn');

  if(journalBtn){
    journalBtn.addEventListener('click', runJournal);
  }
  if(journalClearBtn){
    journalClearBtn.addEventListener('click', function(){
      journalTextEl.value = '';
      journalAmountEl.value = '';
      journalResultEl.hidden = true;
    });
  }

  // কুইক এক্সাম্পল চিপস (Quick Examples)
  var JOURNAL_EXAMPLES = [
    'নগদে পণ্য ক্রয় ১০০০ টাকা',
    'Cash purchase 1000',
    'ধারে পণ্য বিক্রয় ২০০০ টাকা',
    'Credit sale 2000',
    'বেতন প্রদান ৫০০০ টাকা',
    'Salary paid 5000',
    'আসবাবপত্র ক্রয় ১০০০০ টাকা',
    'Furniture purchased 10000',
    'ব্যাংকে জমা ৫০০০ টাকা',
    'Deposited into bank 5000',
    'মালিক নগদ মূলধন আনলেন ৫০০০০ টাকা',
    'Owner invested cash 50000'
  ];

  var chipRow = document.getElementById('journalChips');
  if(chipRow){
    JOURNAL_EXAMPLES.forEach(function(ex){
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = ex;
      chip.addEventListener('click', function(){
        journalTextEl.value = ex;
        var ext = extractAmount(ex);
        journalAmountEl.value = ext || 1000;
        runJournal();
      });
      chipRow.appendChild(chip);
    });
  }

  // ==========================================
  // ৭. গ্লোবাল ইভেন্ট ও ট্যাব সুইচিং
  // ==========================================
  var historyToggleBtn = document.getElementById('historyToggle');
  if(historyToggleBtn){
    historyToggleBtn.addEventListener('click', function(){
      var expanded = historyToggleBtn.getAttribute('aria-expanded') === 'true';
      historyToggleBtn.setAttribute('aria-expanded', String(!expanded));
      historyListEl.hidden = expanded;
    });
  }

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