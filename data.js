// Sterlitee ERP — mock real-estate dataset (Bengaluru-focused). Deterministic seed.
(function () {
  let s = 20261122;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pad = (n, w = 4) => String(n).padStart(w, "0");
  const date = (from, to) => {
    const d = new Date(from.getTime() + rnd() * (to - from));
    return d.toISOString().slice(0, 10);
  };
  const T0 = new Date("2025-11-01"), T1 = new Date("2026-11-20");

  const first = ["Aarav","Vivaan","Aditya","Arjun","Rohan","Karthik","Pranav","Siddharth","Rahul","Vikram","Naveen","Manjunath","Suresh","Raghavendra","Prakash","Harish","Ananya","Diya","Kavya","Meera","Priya","Sneha","Divya","Lakshmi","Pooja","Shruti","Deepa","Nandini","Aishwarya","Bhavana","Rekha","Swathi","Imran","Faisal","Joseph","Thomas","Gurpreet","Abhishek","Nikhil","Varun"];
  const last = ["Gowda","Reddy","Rao","Shetty","Hegde","Nair","Iyer","Menon","Kulkarni","Sharma","Patil","Murthy","Prasad","Kumar","Naidu","Pai","Kamath","Bhat","Agarwal","Gupta","Verma","Khan","D'Souza","Fernandes","Singh","Chatterjee","Joshi","Desai","Krishnan","Subramanian"];
  const name = () => `${pick(first)} ${pick(last)}`;
  const phone = () => `+91 ${pick(["98","99","97","96","90","88","80","70","63"])}${int(100,999)} ${int(10000,99999)}`;
  const email = (n) => n.toLowerCase().replace(/[^a-z ]/g, "").replace(" ", ".") + "@" + pick(["gmail.com","outlook.com","yahoo.co.in","rediffmail.com"]);
  const pan = () => Array.from({length:5},()=>String.fromCharCode(65+int(0,25))).join("") + int(1000,9999) + String.fromCharCode(65+int(0,25));
  const employers = ["Infosys","Wipro","TCS","Accenture","Flipkart","Swiggy","Amazon India","Google India","Microsoft IDC","Bosch India","Biocon","ISRO","IBM India","Goldman Sachs Bengaluru","Cisco","SAP Labs","Razorpay","Zerodha","HAL","Self-employed"];

  const projects = [
    { id: "PRJ-0001", name: "Sterlitee Regal Park", locality: "Sarjapur Road", pin: "562125", type: "Apartments", towers: 6, units: 540, rera: "PRM/KA/RERA/1251/308/PR/230615/005921", status: "Under Construction", progress: 64, launch: "2023-06-15", possession: "2027-03-31", rate: 7450, land: "8.2 Acres" },
    { id: "PRJ-0002", name: "Sterlitee Lakeview Residences", locality: "Hennur Road", pin: "560077", type: "Apartments", towers: 4, units: 320, rera: "PRM/KA/RERA/1251/309/PR/240212/006488", status: "Under Construction", progress: 41, launch: "2024-02-12", possession: "2027-12-31", rate: 8200, land: "5.6 Acres" },
    { id: "PRJ-0003", name: "Sterlitee Greens Villas", locality: "Devanahalli", pin: "562110", type: "Villas", towers: 0, units: 142, rera: "PRM/KA/RERA/1250/303/PR/220930/005277", status: "Ready to Move", progress: 100, launch: "2022-09-30", possession: "2025-08-31", rate: 6900, land: "22 Acres" },
    { id: "PRJ-0004", name: "Sterlitee Tech Square", locality: "Whitefield", pin: "560066", type: "Commercial", towers: 2, units: 180, rera: "PRM/KA/RERA/1251/446/PR/250120/007102", status: "Under Construction", progress: 22, launch: "2025-01-20", possession: "2028-06-30", rate: 11500, land: "3.1 Acres" },
    { id: "PRJ-0005", name: "Sterlitee Orchid Plots", locality: "Kanakapura Road", pin: "560082", type: "Plots", towers: 0, units: 260, rera: "PRM/KA/RERA/1251/310/PR/240805/006901", status: "Phase 1 Delivered", progress: 85, launch: "2024-08-05", possession: "2026-02-28", rate: 4200, land: "31 Acres" },
    { id: "PRJ-0006", name: "Sterlitee Skyline", locality: "Hebbal", pin: "560024", type: "Apartments", towers: 3, units: 228, rera: "Applied", status: "Pre-Launch", progress: 5, launch: "2026-12-15", possession: "2030-03-31", rate: 12800, land: "4.0 Acres" },
  ];

  const config = { Apartments: [["2 BHK",1150,1320],["3 BHK",1540,1850],["3.5 BHK",1980,2150],["4 BHK",2450,2900]], Villas: [["3 BHK Villa",2400,2800],["4 BHK Villa",3200,3900]], Commercial: [["Office Space",900,3500],["Retail Shop",350,1200]], Plots: [["Plot 30x40",1200,1200],["Plot 30x50",1500,1500],["Plot 40x60",2400,2400]] };
  const facing = ["East","North","West","North-East","South"];

  const units = [];
  projects.forEach((p) => {
    const n = Math.min(p.units, p.type === "Plots" ? 40 : 45);
    for (let i = 0; i < n; i++) {
      const [cfg, a, b] = pick(config[p.type]);
      const area = int(a, b);
      const tower = p.towers ? `T${int(1, p.towers)}` : (p.type === "Villas" ? "Villa" : "Plot");
      const floor = p.towers ? int(1, 22) : 0;
      const no = p.towers ? `${tower}-${floor}${pad(int(1, 8), 2)}` : `${tower}-${pad(i + 1, 3)}`;
      const rate = p.rate + (p.towers ? floor * 35 : 0) + int(-200, 300);
      const r = rnd();
      const status = p.status === "Pre-Launch" ? (r < 0.15 ? "Blocked" : "Available") : r < 0.55 ? "Sold" : r < 0.68 ? "Booked" : r < 0.75 ? "Blocked" : "Available";
      units.push({ id: `UNIT-${pad(units.length + 1, 5)}`, project: p.name, unit_no: no, configuration: cfg, super_area: area, carpet_area: Math.round(area * (p.type === "Plots" ? 1 : 0.72)), facing: pick(facing), floor, rate, value: area * rate + (p.type === "Plots" ? 0 : int(4, 9) * 100000), status });
    }
  });

  const sources = ["Website","99acres","MagicBricks","Housing.com","Walk-in","Channel Partner","Referral","Facebook Ads","Google Ads","Property Expo – BIEC"];
  const leadStatus = ["New","Contacted","Site Visit Scheduled","Site Visit Done","Negotiation","Converted","Lost"];
  const budgets = ["₹60L – 80L","₹80L – 1Cr","₹1Cr – 1.5Cr","₹1.5Cr – 2Cr","₹2Cr – 3Cr","₹3Cr+"];
  const sales = ["Ramesh Gowda","Anitha Shetty","Kiran Kumar","Sowmya Rao","Mohammed Irfan","Pallavi Hegde"];
  const leads = Array.from({ length: 120 }, (_, i) => {
    const n = name(); const p = pick(projects);
    return { id: `CRM-LEAD-2026-${pad(i + 1, 5)}`, lead_name: n, mobile: phone(), email: email(n), source: pick(sources), project: p.name, configuration: pick(config[p.type])[0], budget: pick(budgets), status: pick(leadStatus), sales_person: pick(sales), occupation: pick(employers), city: pick(["Bengaluru","Bengaluru","Bengaluru","Bengaluru","Hyderabad","Chennai","Mysuru","Pune","Dubai (NRI)","USA (NRI)"]), created: date(T0, T1) };
  }).sort((a, b) => b.created.localeCompare(a.created));

  const partners = ["Square Yards","PropTiger","Anarock","NoBroker Partners","Bangalore Realty Hub","Namma Homes Consultants","Silicon City Properties","Garden City Estates","HomeKraft Advisors","Sai Krishna Realtors"].map((n, i) => ({ id: `CP-${pad(i + 1, 3)}`, partner: n, contact: name(), mobile: phone(), rera: `PRM/KA/RERA/1251/${int(300,450)}/AG/${int(210101,251231)}/00${int(1000,9999)}`, commission: `${pick([1.5, 2, 2.5, 3])}%`, bookings: int(2, 28), city: "Bengaluru" }));

  const banks = ["SBI Home Loans","HDFC Bank","ICICI Bank","Axis Bank","LIC Housing Finance","Bank of Baroda","Canara Bank","Kotak Mahindra Bank","Self-funded"];
  const customers = [], bookings = [], payments = [];
  units.filter((u) => u.status === "Sold" || u.status === "Booked").forEach((u, i) => {
    const n = name(); const cid = `CUST-${pad(i + 1, 5)}`;
    customers.push({ id: cid, customer_name: n, mobile: phone(), email: email(n), pan: pan(), occupation: pick(employers), address: `${int(1,450)}, ${pick(["HSR Layout","Koramangala","Indiranagar","Jayanagar","JP Nagar","BTM Layout","Marathahalli","Bellandur","Malleshwaram","Rajajinagar","Yelahanka","Banashankari","Basavanagudi","Electronic City","Hebbal"])}, Bengaluru`, type: pick(["Individual","Individual","Individual","NRI","Company"]) });
    const bdate = date(new Date("2024-01-01"), T1);
    const paid = Math.round(u.value * (u.status === "Sold" ? (0.3 + rnd() * 0.6) : (0.1 + rnd() * 0.1)));
    const gst = /Plot/.test(u.configuration) ? 0 : Math.round(u.value * 0.05);
    bookings.push({ id: `BKG-2026-${pad(i + 1, 5)}`, customer: n, project: u.project, unit: u.unit_no, configuration: u.configuration, booking_date: bdate, agreement_value: u.value, gst, stamp_duty: Math.round(u.value * 0.056), received: paid, outstanding: u.value + gst - paid, loan: pick(banks), status: u.status === "Sold" ? pick(["Agreement Signed","Agreement Signed","Registered","Loan Disbursing"]) : "Booking Confirmed", channel_partner: rnd() < 0.4 ? pick(partners).partner : "Direct" });
    const stages = ["Booking Amount","Agreement (10%)","Foundation (15%)","Plinth (10%)","Slab 4 (10%)","Slab 8 (10%)","Slab 12 (10%)"];
    let left = paid, k = 0;
    while (left > 0 && k < stages.length) {
      const amt = k === 0 ? Math.min(left, pick([200000, 300000, 500000, 1000000])) : Math.min(left, Math.round(u.value * 0.1));
      payments.push({ id: `REC-2026-${pad(payments.length + 1, 5)}`, customer: n, booking: `BKG-2026-${pad(i + 1, 5)}`, milestone: stages[k], amount: amt, mode: k === 0 ? pick(["Cheque","NEFT","UPI"]) : pick(["NEFT","RTGS","Bank Loan Disbursal"]), reference: pick(["UTR","CHQ","IMPS"]) + int(10000000, 99999999), date: date(new Date(bdate), T1), status: rnd() < 0.93 ? "Cleared" : "Pending Clearance" });
      left -= amt; k++;
    }
  });
  payments.sort((a, b) => b.date.localeCompare(a.date));

  const vendors = [["UltraTech Cement","Cement","29AAACU1234F1Z5"],["JSW Steel","TMT Steel","29AAACJ4321K1Z2"],["Kajaria Ceramics","Tiles & Flooring","29AABCK8765L1ZQ"],["Asian Paints","Paints","29AAACA3333P1Z9"],["Havells India","Electricals","29AAACH5555D1Z1"],["Jaquar & Co","Sanitaryware","29AAACJ7777R1Z3"],["Schindler India","Elevators","29AAACS2468E1Z7"],["Bangalore Ready Mix","RMC Concrete","29AAGFB1357M1Z0"],["Sri Lakshmi Sand Suppliers","M-Sand","29ABQPL2468N1Z4"],["Fenesta Building Systems","UPVC Windows","29AAACF9876W1Z6"],["Kirloskar Brothers","Pumps & STP","29AAACK1122P1Z8"],["Polycab India","Cables & Wires","29AAACP3344C1Z2"]].map(([v, c, g], i) => ({ id: `SUP-${pad(i + 1, 3)}`, supplier: v, category: c, gstin: g, contact: name(), mobile: phone(), city: pick(["Bengaluru","Bengaluru","Hosur","Tumakuru","Mumbai","Chennai"]) }));

  const pos = Array.from({ length: 48 }, (_, i) => {
    const v = pick(vendors); const p = pick(projects.filter((x) => x.progress < 100));
    const items = { Cement: ["OPC 53 Grade Cement", "bags", 410], "TMT Steel": ["Fe550D TMT Bars", "MT", 62000], "Tiles & Flooring": ["Vitrified Tiles 800x800", "sq.ft", 78], Paints: ["Interior Emulsion", "litres", 320], Electricals: ["Modular Switches", "nos", 145], Sanitaryware: ["Wall-hung WC Set", "sets", 18500], Elevators: ["13-Passenger Lift", "nos", 2850000], "RMC Concrete": ["M30 Ready Mix", "cu.m", 5600], "M-Sand": ["Manufactured Sand", "tonnes", 1150], "UPVC Windows": ["Sliding Window 2-track", "nos", 24500], "Pumps & STP": ["STP 150 KLD Package", "nos", 3200000], "Cables & Wires": ["FR Cable 2.5 sq.mm", "coils", 2650] }[v.category];
    const qty = items[2] > 1000000 ? int(1, 4) : items[2] > 10000 ? int(5, 120) : int(200, 8000);
    const net = qty * items[2];
    return { id: `PUR-ORD-2026-${pad(i + 1, 5)}`, supplier: v.supplier, project: p.name, item: items[0], qty: `${qty.toLocaleString("en-IN")} ${items[1]}`, net, gst: Math.round(net * (v.category === "Cement" ? 0.28 : 0.18)), date: date(T0, T1), status: pick(["Draft","To Receive and Bill","To Receive and Bill","To Bill","Completed","Completed"]) };
  }).sort((a, b) => b.date.localeCompare(a.date));

  const taskNames = ["Excavation","Foundation & Footing","Basement Raft","Plinth Beam","Slab Casting","Blockwork","Electrical Conduiting","Plumbing Rough-in","Internal Plastering","External Painting","Flooring","Lift Installation","STP Commissioning","Landscaping","Clubhouse Finishing","OC Application – BBMP/BDA"];
  const tasks = [];
  projects.forEach((p) => {
    taskNames.forEach((t, i) => {
      const pct = Math.max(0, Math.min(100, Math.round((p.progress - (i / taskNames.length) * 100) * 2.5 + int(-10, 10))));
      if (p.status === "Pre-Launch" && i > 2) return;
      tasks.push({ id: `TASK-${pad(tasks.length + 1, 5)}`, subject: `${t}${p.towers > 1 && i > 3 && i < 11 ? " – " + "T" + int(1, p.towers) : ""}`, project: p.name, assigned: pick(["Er. Venkatesh M","Er. Shilpa K","Er. Arvind Rao","Er. Mahesh B","Er. Fathima S"]), contractor: pick(["L&T Construction","Shapoorji Pallonji","Ahluwalia Contracts","In-house","Sobha Contracting"]), progress: pct, status: pct >= 100 ? "Completed" : pct > 0 ? (rnd() < 0.15 ? "Overdue" : "Working") : "Open", due: date(new Date("2026-01-01"), new Date("2028-06-30")) });
    });
  });

  const depts = ["Sales","CRM","Projects","Finance","Legal","Procurement","HR","Marketing","Facility Management"];
  const desig = { Sales: "Sales Manager", CRM: "CRM Executive", Projects: "Site Engineer", Finance: "Accountant", Legal: "Legal Officer", Procurement: "Purchase Executive", HR: "HR Executive", Marketing: "Marketing Manager", "Facility Management": "FM Supervisor" };
  const employees = Array.from({ length: 36 }, (_, i) => { const n = name(); const d = pick(depts); return { id: `HR-EMP-${pad(i + 1, 5)}`, employee_name: n, department: d, designation: desig[d], branch: pick(["Corporate Office – MG Road","Site Office – Sarjapur","Site Office – Hennur","Site Office – Whitefield","Sales Lounge – Hebbal"]), mobile: phone(), joining: date(new Date("2018-01-01"), T1), status: rnd() < 0.94 ? "Active" : "On Leave" }; });

  const visits = leads.filter((l) => /Site Visit|Negotiation|Converted/.test(l.status)).map((l, i) => ({ id: `SV-2026-${pad(i + 1, 5)}`, lead: l.lead_name, project: l.project, date: date(new Date("2026-09-01"), new Date("2026-12-10")), slot: pick(["10:00 AM","11:30 AM","2:00 PM","3:30 PM","5:00 PM"]), pickup: pick(["Yes – Cab","No","Yes – Cab","No"]), executive: l.sales_person, outcome: l.status === "Site Visit Scheduled" ? "Scheduled" : pick(["Interested","Hot","Thinking","Not Interested","Revisit"]) }));

  window.STERLITEE = { projects, units, leads, partners, customers, bookings, payments, vendors, pos, tasks, employees, visits };
})();
