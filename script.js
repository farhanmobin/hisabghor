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
      var statusText = row.ok ? '✅ মিলেছে / Balanced' : '❌ মিলেনি / Unbalanced';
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
          this.showBanner('⚠️ হিসাব করতে অন্তত দুইটি ঘরে মান দিন। / Please enter values in at least two fields.', false);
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
          this.showBanner('✅ অজানা মান বের করা হয়েছে। / Unknown value calculated.', true);
          setScale(0);
          history.push({ time: nowLabel(), assets:a, liabilities:l, equity:e, ok:true });
          renderHistory();
          return;
        }

        // filled === 3 → সমীকরণ মিলছে কিনা যাচাই
        var diff = a - (l + e);
        var ok = Math.abs(diff) < 0.005;
        if(ok){
          this.showBanner('✅ সমীকরণ মিলেছে — সম্পদ = দায় + মালিকানা স্বত্ব / Equation Balanced — Assets = Liabilities + Equity', true);
        } else {
          var diffText = fmt(Math.abs(diff));
          var heavier = diff > 0 ? 'সম্পদ পাশ / Assets Side' : 'দায়+স্বত্ব পাশ / Liabilities+Equity Side';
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

  // ---- হিসাবের খাতা টগল ----
  var historyToggleBtn = document.getElementById('historyToggle');
  if(historyToggleBtn){
    historyToggleBtn.addEventListener('click', function(){
      var expanded = historyToggleBtn.getAttribute('aria-expanded') === 'true';
      historyToggleBtn.setAttribute('aria-expanded', String(!expanded));
      historyListEl.hidden = expanded;
    });
  }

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

  // ---- জার্নাল এন্ট্রি রুল ইঞ্জিন (দ্বিভাষিক / Bilingual Support) ----
  function cashOrBank(bank){
    return bank 
      ? 'ব্যাংক হিসাব / Bank A/C' 
      : 'নগদ হিসাব / Cash A/C'; 
  }

  var JOURNAL_RULES = [
    { // কুঋণ / Bad Debts
      test: function(t){ return /কুঋণ|অনাদায়ী|bad\s*debt|uncollectible/i.test(t); },
      build: function(t, bank){ 
        return { 
          debit: 'কুঋণ খরচ হিসাব / Bad Debts Expense A/C', 
          credit: 'দেনাদার হিসাব / Accounts Receivable A/C', 
          noteBn: 'সম্ভাব্য না-পাওয়া পাওনা খরচ হিসেবে ধরা হলো, দেনাদার কমলো।',
          noteEn: 'Uncollectible amount recognized as bad debt expense, reducing receivables.'
        }; 
      }
    },
    { // অবচয় / Depreciation
      test: function(t){ return /অবচয়|depreciation|depreciat/i.test(t); },
      build: function(t){
        var isEquip = /যন্ত্রপাতি|equipment|machinery/i.test(t);
        var isFurn = /আসবাবপত্র|furniture/i.test(t);
        var assetBn = isEquip ? 'যন্ত্রপাতি' : (isFurn ? 'আসবাবপত্র' : 'স্থায়ী সম্পদ');
        var assetEn = isEquip ? 'Equipment' : (isFurn ? 'Furniture' : 'Fixed Asset');
        return { 
          debit: 'অবচয় খরচ হিসাব / Depreciation Expense A/C', 
          credit: 'সঞ্চিত অবচয় হিসাব — ' + assetBn + ' / Accumulated Depreciation — ' + assetEn, 
          noteBn: assetBn + 'র মূল্য ব্যবহারজনিত কারণে কমলো, খরচ বাড়লো।',
          noteEn: 'Depreciation expense recorded for ' + assetEn.toLowerCase() + ', increasing accumulated depreciation.'
        }; 
      }
    },
    { // মালিকের ব্যক্তিগত উত্তোলন / Drawings
      test: function(t){ return (/উত্তোলন|drawings|withdrew|withdraw/i.test(t)) && (/মালিক|ব্যক্তিগত|owner|personal/i.test(t) || !/ব্যাংক|bank/i.test(t)); },
      build: function(t, bank){ 
        return { 
          debit: 'উত্তোলন হিসাব / Owner's Drawings A/C', 
          credit: cashOrBank(bank), 
          noteBn: 'মালিক ব্যক্তিগত কাজে টাকা তুললেন, তাই মালিকানা স্বত্ব কমলো।',
          noteEn: 'Owner withdrew cash/bank funds for personal use, reducing equity.'
        }; 
      }
    },
    { // ব্যাংকে জমা / Deposit to Bank
      test: function(t){ return (/ব্যাংক|bank/i.test(t)) && (/জমা|deposit|paid into/i.test(t)) && !/উত্তোলন|withdraw/i.test(t); },
      build: function(){ 
        return { 
          debit: 'ব্যাংক হিসাব / Bank A/C', 
          credit: 'নগদ হিসাব / Cash A/C', 
          noteBn: 'নগদ কমে ব্যাংক ব্যালেন্স বাড়লো।',
          noteEn: 'Cash deposited into the bank account, transferring asset type.'
        }; 
      }
    },
    { // ব্যাংক থেকে উত্তোলন (ব্যবসার জন্য) / Cash Withdrawal from Bank
      test: function(t){ return (/ব্যাংক|bank/i.test(t)) && (/উত্তোলন|withdraw/i.test(t)) && !/মালিক|ব্যক্তিগত|owner|personal/i.test(t); },
      build: function(){ 
        return { 
          debit: 'নগদ হিসাব / Cash A/C', 
          credit: 'ব্যাংক হিসাব / Bank A/C', 
          noteBn: 'ব্যাংক ব্যালেন্স কমে নগদ বাড়লো।',
          noteEn: 'Cash withdrawn from bank for business operations.'
        }; 
      }
    },
    { // ঋণ গ্রহণ / Loan Received
      test: function(t){ return /ঋণ|loan|borrow/i.test(t) && /গ্রহণ|নিলেন|নেওয়া|received|borrowed|took/i.test(t); },
      build: function(t, bank){ 
        return { 
          debit: cashOrBank(bank), 
          credit: 'ঋণ হিসাব / Loan Payable A/C', 
          noteBn: 'ঋণ নেওয়ায় সম্পদ ও দায় দুটোই বাড়লো।',
          noteEn: 'Loan taken, increasing cash/bank assets and loan liability.'
        }; 
      }
    },
    { // ঋণ পরিশোধ / Loan Repayment
      test: function(t){ return /ঋণ|loan/i.test(t) && /পরিশোধ|শোধ|repaid|paid back|repayment/i.test(t); },
      build: function(t, bank){ 
        return { 
          debit: 'ঋণ হিসাব / Loan Payable A/C', 
          credit: cashOrBank(bank), 
          noteBn: 'ঋণ শোধ করায় দায় কমলো, নগদ/ব্যাংকও কমলো।',
          noteEn: 'Loan liability paid off, reducing liabilities and cash/bank.'
        }; 
      }
    },
    { // মূলধন বিনিয়োগ / Capital Investment
      test: function(t){ return /মূলধন|capital|invest/i.test(t) && /বিনিয়োগ|আনয়ন|আনলেন|শুরু|invested|started|introduced/i.test(t); },
      build: function(t, bank){ 
        return { 
          debit: cashOrBank(bank), 
          credit: 'মূলধন হিসাব / Owner's Capital A/C', 
          noteBn: 'ব্যবসায় নতুন সম্পদ ঢুকলো এবং মালিকানা স্বত্ব বাড়লো।',
          noteEn: 'Capital invested into the business, increasing cash and equity.'
        }; 
      }
    },
    { // স্থায়ী সম্পদ ক্রয় / Purchase Fixed Assets
      test: function(t){ return /ক্রয়|purchase|bought/i.test(t) && /আসবাবপত্র|যন্ত্রপাতি|জমি|ভবন|দালান|যানবাহন|গাড়ি|কম্পিউটার|furniture|equipment|machinery|land|building|vehicle|car|computer/i.test(t); },
      build: function(t, bank){
        var mBn = t.match(/আসবাবপত্র|যন্ত্রপাতি|জমি|ভবন|দালান|যানবাহন|গাড়ি|কম্পিউটার/i);
        var mEn = t.match(/furniture|equipment|machinery|land|building|vehicle|car|computer/i);
        
        var assetBn = mBn ? mBn[0] : 'স্থায়ী সম্পদ';
        var assetEn = mEn ? mEn[0] : 'Fixed Asset';
        assetEn = assetEn.charAt(0).toUpperCase() + assetEn.slice(1);

        var isCredit = /ধারে|বাকিতে|credit|on account/i.test(t);
        var creditAccount = isCredit 
          ? 'পাওনাদার হিসাব / Accounts Payable A/C' 
          : cashOrBank(bank);

        return { 
          debit: assetBn + ' হিসাব / ' + assetEn + ' A/C', 
          credit: creditAccount, 
          noteBn: assetBn + ' কিনে ব্যবসার সম্পদ বাড়লো।',
          noteEn: 'Purchased ' + assetEn.toLowerCase() + ', increasing assets.'
        }; 
      }
    },
    { // ক্রয় ফেরত / Purchase Return
      test: function(t){ return /ক্রয়|purchase/i.test(t) && /ফেরত|return/i.test(t); },
      build: function(){ 
        return { 
          debit: 'পাওনাদার হিসাব / Accounts Payable A/C', 
          credit: 'ক্রয় ফেরত হিসাব / Purchase Returns A/C', 
          noteBn: 'কেনা পণ্য ফেরত দেওয়ায় পাওনাদারের কাছে দায় কমলো।',
          noteEn: 'Returned purchased goods, reducing payable liability and purchases.'
        }; 
      }
    },
    { // বিক্রয় ফেরত / Sales Return
      test: function(t){ return /বিক্রয়|sales|sell/i.test(t) && /ফেরত|return/i.test(t); },
      build: function(){ 
        return { 
          debit: 'বিক্রয় ফেরত হিসাব / Sales Returns A/C', 
          credit: 'দেনাদার হিসাব / Accounts Receivable A/C', 
          noteBn: 'বিক্রি করা পণ্য ফেরত এলে দেনাদারের কাছে পাওনা কমলো।',
          noteEn: 'Goods returned by customer, reducing receivables and sales.'
        }; 
      }
    },
    { // ধারে পণ্য ক্রয় / Purchase Goods on Credit
      test: function(t){ return /ক্রয়|purchase|bought/i.test(t) && /ধারে|বাকিতে|credit|on account/i.test(t); },
      build: function(){ 
        return { 
          debit: 'ক্রয় হিসাব / Purchases A/C', 
          credit: 'পাওনাদার হিসাব / Accounts Payable A/C', 
          noteBn: 'ধারে কেনায় পণ্য বাড়লো, সাথে সাথে দায়ও বাড়লো।',
          noteEn: 'Purchased goods on credit, increasing expenses and payable liability.'
        }; 
      }
    },
    { // নগদে/ব্যাংকে পণ্য ক্রয় / Cash/Bank Purchase
      test: function(t){ return /ক্রয়|purchase|bought/i.test(t); },
      build: function(t, bank){ 
        return { 
          debit: 'ক্রয় হিসাব / Purchases A/C', 
          credit: cashOrBank(bank), 
          noteBn: 'পণ্য কেনায় নগদ/ব্যাংক কমলো।',
          noteEn: 'Purchased goods for cash/bank payment.'
        }; 
      }
    },
    { // ধারে পণ্য বিক্রয় / Sales on Credit
      test: function(t){ return /বিক্রয়|sales|sold/i.test(t) && /ধারে|বাকিতে|credit|on account/i.test(t); },
      build: function(){ 
        return { 
          debit: 'দেনাদার হিসাব / Accounts Receivable A/C', 
          credit: 'বিক্রয় হিসাব / Sales A/C', 
          noteBn: 'ধারে বিক্রি করায় ক্রেতার কাছে পাওনা তৈরি হলো।',
          noteEn: 'Sold goods on credit, creating accounts receivable.'
        }; 
      }
    },
    { // নগদে/ব্যাংকে পণ্য বিক্রয় / Cash/Bank Sales
      test: function(t){ return /বিক্রয়|sales|sold/i.test(t); },
      build: function(t, bank){ 
        return { 
          debit: cashOrBank(bank), 
          credit: 'বিক্রয় হিসাব / Sales A/C', 
          noteBn: 'পণ্য বিক্রি করায় নগদ/ব্যাংক বাড়লো।',
          noteEn: 'Sold goods for cash/bank, increasing revenues.'
        }; 
      }
    },
  ];

  // সাধারণ খরচ/আয় — শব্দ চিনে বলে দেয় এটা খরচ নাকি আয়
  var EXPENSE_WORDS = [
    [/বেতন|salary|salaries/i, 'বেতন খরচ হিসাব / Salary Expense A/C'],
    [/মজুরি|wages|wage/i, 'মজুরি খরচ হিসাব / Wages Expense A/C'],
    [/ভাড়া|rent/i, 'ভাড়া খরচ হিসাব / Rent Expense A/C'],
    [/বিজ্ঞাপন|advertisement|advertising/i, 'বিজ্ঞাপন খরচ হিসাব / Advertising Expense A/C'],
    [/বিদ্যুৎ|ইউটিলিটি|electricity|utility|utilities/i, 'বিদ্যুৎ ও ইউটিলিটি বিল / Electricity & Utility Expense A/C'],
    [/বিমা|বীমা|insurance/i, 'বিমা প্রিমিয়াম হিসাব / Insurance Expense A/C'],
    [/কমিশন|commission/i, 'কমিশন খরচ হিসাব / Commission Expense A/C'],
    [/সুদ|interest/i, 'সুদ খরচ হিসাব / Interest Expense A/C'],
    [/স্টেশনারি|লেখার সামগ্রী|stationery|office supplies/i, 'মনিহারি/স্টেশনারি খরচ / Stationery Expense A/C'],
    [/পরিবহন|carriage|freight|transport/i, 'পরিবহন খরচ হিসাব / Carriage & Freight Expense A/C'],
  ];

  var INCOME_WORDS = [
    [/ভাড়া|rent/i, 'ভাড়া আয় হিসাব / Rent Income A/C'],
    [/কমিশন|commission/i, 'কমিশন আয় হিসাব / Commission Income A/C'],
    [/সুদ|interest/i, 'সুদ আয় হিসাব / Interest Income A/C'],
  ];

  function tryExpenseIncome(text, bank){
    var isIncome = /প্রাপ্তি|পেলাম|আদায়|পাওয়া গেলো|আয় হলো|received|earned|income|revenue/i.test(text);
    var list = isIncome ? INCOME_WORDS : EXPENSE_WORDS;
    
    for(var i=0; i<list.length; i++){
      if(list[i][0].test(text)){
        if(isIncome){
          return { 
            debit: cashOrBank(bank), 
            credit: list[i][1], 
            noteBn: 'আয় হওয়ায় নগদ/ব্যাংক বাড়লো।',
            noteEn: 'Income received, increasing cash/bank assets.'
          };
        }
        return { 
          debit: list[i][1], 
          credit: cashOrBank(bank), 
          noteBn: 'খরচ হওয়ায় নগদ/ব্যাংক কমলো এবং মালিকানা স্বত্ব কমলো।',
          noteEn: 'Expense incurred, reducing cash/bank and equity.'
        };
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
      journalResultEl.innerHTML = '<div style="padding: 12px; color: #721c24; background-color: #f8d7da; border: 1px solid #f5c6cb; border-radius: 6px;">' +
        '❌ <strong>লেনদেনটি চেনা যায়নি / Transaction Unrecognized</strong><br>' +
        'অনুগ্রহ করে আরেকটু স্পষ্ট করে লেখুন (যেমন: "নগদে", "ধারে", "Paid", "Received", "Bought") অথবা নিচের উদাহরণে ক্লিক করুন।' +
        '</div>';
      return;
    }

    var todayStr = new Date().toISOString().split('T')[0];
    var formattedAmt = fmt(amount);

    journalResultEl.hidden = false;
    journalResultEl.className = 'journal-result';

    // জার্নালের ছক/টেবিল স্টাইলে রেন্ডারিং (Journal Table Box Format)
    journalResultEl.innerHTML = '' +
      '<div class="journal-box" style="margin-top: 15px; font-family: inherit;">' +
        '<div style="text-align: center; font-weight: bold; font-size: 1.1em; margin-bottom: 8px; color: #2c3e50;">' +
          'জাবেদা দাখিলা / Journal Entry' +
        '</div>' +
        '<table class="journal-table" style="width: 100%; border-collapse: collapse; border: 1px solid #000; font-size: 0.9em; text-align: left;">' +
          '<thead>' +
            '<tr style="background-color: #f2f2f2; border-bottom: 1px solid #000;">' +
              '<th style="border-right: 1px solid #000; padding: 6px; width: 15%;">তারিখ / Date</th>' +
              '<th style="border-right: 1px solid #000; padding: 6px; width: 45%;">হিসাবের নাম ও বিবরণ / Accounts & Explanation</th>' +
              '<th style="border-right: 1px solid #000; padding: 6px; width: 10%; text-align: center;">খ.পৃ / Ref</th>' +
              '<th style="border-right: 1px solid #000; padding: 6px; width: 15%; text-align: right;">ডেবিট / Debit (৳)</th>' +
              '<th style="padding: 6px; width: 15%; text-align: right;">ক্রেডিট / Credit (৳)</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' +
            '<!-- Debit Row -->' +
            '<tr style="border-bottom: 1px dotted #ccc;">' +
              '<td style="border-right: 1px solid #000; padding: 6px; vertical-align: top;" rowspan="2">' + todayStr + '</td>' +
              '<td style="border-right: 1px solid #000; padding: 6px; font-weight: bold; color: #1b5e20;">' + entry.debit + '</td>' +
              '<td style="border-right: 1px solid #000; padding: 6px; text-align: center;">-</td>' +
              '<td style="border-right: 1px solid #000; padding: 6px; text-align: right; font-weight: bold;">' + formattedAmt + '</td>' +
              '<td style="padding: 6px; text-align: right;">-</td>' +
            '</tr>' +
            '<!-- Credit Row -->' +
            '<tr style="border-bottom: 1px solid #000;">' +
              '<td style="border-right: 1px solid #000; padding: 6px; padding-left: 25px; font-weight: bold; color: #b71c1c;">' + entry.credit + '</td>' +
              '<td style="border-right: 1px solid #000; padding: 6px; text-align: center;">-</td>' +
              '<td style="border-right: 1px solid #000; padding: 6px; text-align: right;">-</td>' +
              '<td style="padding: 6px; text-align: right; font-weight: bold;">' + formattedAmt + '</td>' +
            '</tr>' +
            '<!-- Explanation Row -->' +
            '<tr style="background-color: #fafafa;">' +
              '<td style="border-right: 1px solid #000; padding: 6px;"></td>' +
              '<td colspan="4" style="padding: 6px; font-style: italic; color: #444; font-size: 0.88em;">' +
                '<strong>বিবরণ (Bangla):</strong> ' + entry.noteBn + '<br>' +
                '<strong>Explanation (English):</strong> ' + entry.noteEn +
              '</td>' +
            '</tr>' +
          '</tbody>' +
        '</table>' +
      '</div>';
  }

  function runJournal(){
    var text = journalTextEl.value.trim();
    var amt = parseFloat(journalAmountEl.value);
    if(!text){
      journalResultEl.hidden = false;
      journalResultEl.className = 'journal-result unmatched';
      journalResultEl.innerHTML = '<div style="padding: 10px; color: #856404; background-color: #fff3cd; border: 1px solid #ffeeba; border-radius: 4px;">⚠️ আগে লেনদেনের বিবরণ লেখো। / Please enter a transaction description first.</div>';
      return;
    }
    if(isNaN(amt)){ amt = 0; }
    var bank = /ব্যাংক|bank/i.test(text);
    var entry = null;
    for(var i=0; i<JOURNAL_RULES.length; i++){
      if(JOURNAL_RULES[i].test(text)){
        entry = JOURNAL_RULES[i].build(text, bank);
        break;
      }
    }
    if(!entry){ entry = tryExpenseIncome(text, bank); }
    renderJournal(entry, amt);
  }

  var journalBtn = document.getElementById('journalBtn');
  if(journalBtn) journalBtn.addEventListener('click', runJournal);
  
  var journalClearBtn = document.getElementById('journalClearBtn');
  if(journalClearBtn){
    journalClearBtn.addEventListener('click', function(){
      journalTextEl.value = '';
      journalAmountEl.value = '';
      journalResultEl.hidden = true;
    });
  }

  var JOURNAL_EXAMPLES = [
    'Owner invested cash $5000 / মালিক নগদ মূলধন এনেছেন',
    'Purchased goods on credit / ধারে পণ্য ক্রয়',
    'Sold goods for cash / নগদে পণ্য বিক্রয়',
    'Paid rent expense / ভাড়া প্রদান করা হলো',
    'Paid salary / বেতন প্রদান',
    'Bought furniture with cash / নগদে আসবাবপত্র ক্রয়',
    'Deposited cash into bank / ব্যাংকে জমা দেওয়া হলো',
    'Withdrew cash from bank / ব্যাংক থেকে উত্তোলন',
    'Owner withdrew money / মালিক ব্যক্তিগত উত্তোলন করলেন',
    'Took a bank loan / ব্যাংক ঋণ গ্রহণ'
  ];
  
  var chipRow = document.getElementById('journalChips');
  if(chipRow){
    chipRow.innerHTML = '';
    JOURNAL_EXAMPLES.forEach(function(ex){
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.style.margin = '3px';
      chip.textContent = ex;
      chip.addEventListener('click', function(){
        journalTextEl.value = ex;
        if(!journalAmountEl.value){ journalAmountEl.value = 5000; }
        runJournal();
      });
      chipRow.appendChild(chip);
    });
  }

  var calcBtn = document.getElementById('calcBtn');
  if(calcBtn) calcBtn.addEventListener('click', function(){ TOOLS.equation.calculate(); });

  var clearBtn = document.getElementById('clearBtn');
  if(clearBtn) clearBtn.addEventListener('click', function(){ TOOLS.equation.clear(); });

  // এন্টার চাপলেও হিসাব হবে
  ['assets','liabilities','equity'].forEach(function(id){
    var el = document.getElementById(id);
    if(el){
      el.addEventListener('keydown', function(ev){
        if(ev.key === 'Enter'){ TOOLS.equation.calculate(); }
      });
    }
  });

})();
