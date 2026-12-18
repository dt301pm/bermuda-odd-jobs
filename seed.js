// Sample data for the demo. Dates are worked out relative to "today",
// so the sample jobs always look upcoming whenever the demo is reset.

function dayOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

function stamp(daysAgo, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function buildSeed() {
  const users = [
    // ---- Workers ----
    {
      id: 'u1', role: 'worker', name: 'Keisha Simmons', parish: 'Paget',
      headline: 'Babysitter & after-school help',
      categories: ['Babysitting', 'Tutoring'],
      bio: 'Born and raised in Paget. I love working with little ones and I am always on time. Happy to help with homework too.',
      background: 'Five years babysitting for families across Paget and Warwick. Former summer camp counsellor at the Bermuda Zoological Society.',
      qualifications: ['Paediatric First Aid (Bermuda Red Cross)', 'Police background check (2026)', 'Associate Degree, Bermuda College'],
      photo: null, joined: stamp(400),
    },
    {
      id: 'u2', role: 'worker', name: 'Marcus Outerbridge', parish: 'Smith\'s',
      headline: 'Handyman — small repairs, painting, roofs',
      categories: ['Handyman', 'Painting'],
      bio: 'No job too small. Leaky taps, sticking doors, touching up shutters, re-whitewashing roof sections.',
      background: '15 years in construction, now running my own small repairs business.',
      qualifications: ['City & Guilds Carpentry', 'Working at Heights certificate'],
      photo: null, joined: stamp(300),
    },
    {
      id: 'u3', role: 'worker', name: 'Ana Pacheco', parish: 'Warwick',
      headline: 'House cleaning & laundry',
      categories: ['Cleaning'],
      bio: 'Thorough, friendly and discreet. I bring my own eco-friendly supplies.',
      background: 'Eight years cleaning homes and holiday rentals along South Shore.',
      qualifications: ['References available'],
      photo: null, joined: stamp(250),
    },
    {
      id: 'u4', role: 'worker', name: 'Devon Trott', parish: 'Southampton',
      headline: 'Gardening, lawn cutting & yard clean-ups',
      categories: ['Gardening'],
      bio: 'I keep your yard looking its best. Hedges, palms, lawns and hurricane clean-up.',
      background: 'Worked for a landscaping company for six years before going independent.',
      qualifications: ['Pesticide Applicator Licence'],
      photo: null, joined: stamp(200),
    },
    {
      id: 'u5', role: 'worker', name: 'Priya Bean', parish: 'Pembroke',
      headline: 'Maths & English tutor (P1 to S4)',
      categories: ['Tutoring'],
      bio: 'Patient tutor who helps students build confidence. Online or in person around Hamilton.',
      background: 'Qualified teacher, taught for 6 years at a Bermuda middle school.',
      qualifications: ['B.Ed (Hons)', 'Bermuda Teaching Council registered'],
      photo: null, joined: stamp(180),
    },
    {
      id: 'u6', role: 'worker', name: 'Jamal Darrell', parish: 'St. George\'s',
      headline: 'Pet sitting & dog walking',
      categories: ['Pet care'],
      bio: 'Dogs, cats, birds, fish. I will treat your pets like my own while you are off island.',
      background: 'Volunteer at the BSPCA for four years.',
      qualifications: ['Pet First Aid'],
      photo: null, joined: stamp(120),
    },
    {
      id: 'u7', role: 'worker', name: 'Shanice Wilson', parish: 'Devonshire',
      headline: 'Event help — serving, set-up, clean-up',
      categories: ['Events', 'Cleaning'],
      bio: 'Planning a party or Cup Match get-together? I can help you set up, serve and clean up after.',
      background: 'Worked in hospitality at two Hamilton hotels.',
      qualifications: ['Food Handler Certificate'],
      photo: null, joined: stamp(90),
    },
    {
      id: 'u8', role: 'worker', name: 'Tyrone Furbert', parish: 'Sandys',
      headline: 'Moving help & deliveries (I have a van)',
      categories: ['Moving', 'Handyman'],
      bio: 'Strong, careful and reliable. I have a small van for moving furniture around the island.',
      background: 'Former delivery driver for a furniture store.',
      qualifications: ['Clean driving record'],
      photo: null, joined: stamp(60),
    },
    // ---- Customers ----
    {
      id: 'c1', role: 'customer', name: 'Sarah Tucker', parish: 'Paget',
      headline: '', categories: [], bio: 'Mum of two in Paget.', background: '', qualifications: [], photo: null, joined: stamp(100),
    },
    {
      id: 'c2', role: 'customer', name: 'James Astwood', parish: 'Hamilton',
      headline: '', categories: [], bio: 'Homeowner in Hamilton Parish.', background: '', qualifications: [], photo: null, joined: stamp(80),
    },
    {
      id: 'c3', role: 'customer', name: 'Linda Robinson', parish: 'Warwick',
      headline: '', categories: [], bio: 'Retired, love my garden.', background: '', qualifications: [], photo: null, joined: stamp(70),
    },
    {
      id: 'c4', role: 'customer', name: 'Michael Smith', parish: 'Pembroke',
      headline: '', categories: [], bio: 'Busy dad, often travelling for work.', background: '', qualifications: [], photo: null, joined: stamp(50),
    },
  ];

  const jobs = [
    {
      id: 'j1', customerId: 'c1', title: 'Babysitter needed Saturday night', category: 'Babysitting',
      description: 'Two children (ages 4 and 7). Bedtime at 8:30. Snacks provided. Need someone confident with bedtime routines.',
      parish: 'Paget', date: dayOffset(3), startTime: '20:00', endTime: '23:00', pay: 60,
      status: 'open', hiredWorkerId: null, createdAt: stamp(1, 9),
    },
    {
      id: 'j2', customerId: 'c2', title: 'Fix sticking front door and two shutters', category: 'Handyman',
      description: 'Front door sticks in humid weather. Two shutters on the east side need re-hanging.',
      parish: 'Hamilton', date: dayOffset(5), startTime: '09:00', endTime: '12:00', pay: null,
      status: 'open', hiredWorkerId: null, createdAt: stamp(2, 14),
    },
    {
      id: 'j3', customerId: 'c3', title: 'Hedge trimming and yard tidy', category: 'Gardening',
      description: 'Oleander hedge along the driveway needs a good trim, plus general yard clean-up. Green waste to be taken to Marsh Folly.',
      parish: 'Warwick', date: dayOffset(7), startTime: '08:00', endTime: '13:00', pay: 150,
      status: 'open', hiredWorkerId: null, createdAt: stamp(1, 16),
    },
    {
      id: 'j4', customerId: 'c4', title: 'Dog walker for one week', category: 'Pet care',
      description: 'Friendly golden retriever needs walking twice a day while I am off island.',
      parish: 'Pembroke', date: dayOffset(10), startTime: '07:00', endTime: '08:00', pay: 25,
      status: 'open', hiredWorkerId: null, createdAt: stamp(0, 8),
    },
    {
      id: 'j5', customerId: 'c1', title: 'Deep clean before family visit', category: 'Cleaning',
      description: '3-bed cottage. Kitchen, bathrooms, floors and windows.',
      parish: 'Paget', date: dayOffset(12), startTime: '10:00', endTime: '15:00', pay: 120,
      status: 'open', hiredWorkerId: null, createdAt: stamp(0, 11),
    },
    {
      id: 'j6', customerId: 'c2', title: 'Help moving a sofa and bed to Somerset', category: 'Moving',
      description: 'Moving a 3-seater sofa and a queen bed from Flatts to Somerset. Need someone with a van.',
      parish: 'Hamilton', date: dayOffset(4), startTime: '13:00', endTime: '16:00', pay: null,
      status: 'open', hiredWorkerId: null, createdAt: stamp(3, 10),
    },
    // Past jobs that are finished, so the sample reviews have a history
    {
      id: 'j7', customerId: 'c3', title: 'Babysitter for anniversary dinner', category: 'Babysitting',
      description: 'One child, age 5.', parish: 'Warwick', date: dayOffset(-20), startTime: '19:00', endTime: '23:00', pay: 70,
      status: 'filled', hiredWorkerId: 'u1', createdAt: stamp(25),
    },
    {
      id: 'j8', customerId: 'c4', title: 'Paint garden wall', category: 'Painting',
      description: 'About 30 feet of garden wall.', parish: 'Pembroke', date: dayOffset(-15), startTime: '08:00', endTime: '16:00', pay: 300,
      status: 'filled', hiredWorkerId: 'u2', createdAt: stamp(20),
    },
    {
      id: 'j9', customerId: 'c1', title: 'Garden clean-up after storm', category: 'Gardening',
      description: 'Fallen branches and palm fronds everywhere.', parish: 'Paget', date: dayOffset(-30), startTime: '08:00', endTime: '12:00', pay: 100,
      status: 'filled', hiredWorkerId: 'u4', createdAt: stamp(35),
    },
  ];

  const applications = [
    { id: 'a1', jobId: 'j1', workerId: 'u1', message: 'Hi Sarah, I would love to help on Saturday. I am first-aid trained and live just down the road in Paget.', createdAt: stamp(0, 12) },
    { id: 'a2', jobId: 'j2', workerId: 'u2', message: 'Morning James. Sticking doors are my speciality! I can bring hinges for the shutters.', createdAt: stamp(1, 9) },
    { id: 'a3', jobId: 'j2', workerId: 'u8', message: 'I can take a look. I do general handyman work as well as moving.', createdAt: stamp(1, 15) },
    { id: 'a4', jobId: 'j3', workerId: 'u4', message: 'Hi Linda, I can do this and take the green waste away in my truck.', createdAt: stamp(0, 7) },
    { id: 'a5', jobId: 'j7', workerId: 'u1', message: 'Happy to help with your anniversary night!', createdAt: stamp(24) },
    { id: 'a6', jobId: 'j8', workerId: 'u2', message: 'I can get that wall painted in a day.', createdAt: stamp(19) },
    { id: 'a7', jobId: 'j9', workerId: 'u4', message: 'I can come Saturday morning.', createdAt: stamp(34) },
  ];

  // Each conversation belongs to one job + one worker. Applying starts it.
  const messages = [
    { id: 'm1', jobId: 'j1', workerId: 'u1', senderId: 'u1', text: applications[0].message, createdAt: stamp(0, 12) },
    { id: 'm2', jobId: 'j1', workerId: 'u1', senderId: 'c1', text: 'Thanks Keisha! That would be great. Can you come for a quick hello on Friday to meet the kids?', createdAt: stamp(0, 13) },
    { id: 'm3', jobId: 'j2', workerId: 'u2', senderId: 'u2', text: applications[1].message, createdAt: stamp(1, 9) },
    { id: 'm4', jobId: 'j2', workerId: 'u8', senderId: 'u8', text: applications[2].message, createdAt: stamp(1, 15) },
    { id: 'm5', jobId: 'j3', workerId: 'u4', senderId: 'u4', text: applications[3].message, createdAt: stamp(0, 7) },
    { id: 'm6', jobId: 'j7', workerId: 'u1', senderId: 'u1', text: applications[4].message, createdAt: stamp(24) },
    { id: 'm7', jobId: 'j7', workerId: 'u1', senderId: 'c3', text: 'Wonderful, you have the job. We are at 12 Middle Road.', createdAt: stamp(24, 14) },
    { id: 'm8', jobId: 'j8', workerId: 'u2', senderId: 'u2', text: applications[5].message, createdAt: stamp(19) },
    { id: 'm9', jobId: 'j9', workerId: 'u4', senderId: 'u4', text: applications[6].message, createdAt: stamp(34) },
  ];

  const reviews = [
    { id: 'r1', workerId: 'u1', customerId: 'c3', jobId: 'j7', rating: 5, text: 'Keisha was brilliant. Our son adored her and the house was tidier than when we left!', createdAt: stamp(19) },
    { id: 'r2', workerId: 'u2', customerId: 'c4', jobId: 'j8', rating: 3, text: 'Good finish on the wall, but he turned up two hours late and did not let me know.', createdAt: stamp(14) },
    { id: 'r3', workerId: 'u4', customerId: 'c1', jobId: 'j9', rating: 5, text: 'Devon cleared the whole yard in one morning. Highly recommend.', createdAt: stamp(29) },
  ];

  // Sample people are all adults, and the workers have confirmed they may work in Bermuda.
  users.forEach((u) => {
    u.ageGroup = 'adult'; u.rightToWork = u.role === 'worker'; u.emailCopies = true;
    u.email = u.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com';
  });
  return { users, jobs, applications, messages, reviews, nextId: 100 };
}

module.exports = { buildSeed };
