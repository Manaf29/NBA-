// Réservoirs de noms, pays et formations pour les prospects inventés.

export interface Origine {
  pays: string[];
  prenoms: string[];
  noms: string[];
  clubs: string[];
}

export const COLLEGES = [
  'Duke', 'Kentucky', 'Kansas', 'North Carolina', 'UCLA', 'Gonzaga', 'Arizona', 'Baylor', 'Houston', 'Auburn',
  'Alabama', 'Michigan State', 'Villanova', 'Texas', 'Tennessee', 'Arkansas', 'Indiana', 'Purdue', 'UConn',
  'Florida', 'Iowa State', 'USC', 'Oregon', 'Creighton', 'Marquette', "St. John's", 'Michigan', 'Illinois',
  'Louisville', 'Texas Tech', 'BYU', 'Wisconsin', 'Ohio State', 'Memphis', 'San Diego State', 'Virginia',
  'Stanford', 'Georgetown', 'Syracuse', 'Miami', 'LSU', 'Ole Miss', 'Maryland', 'Xavier', 'Dayton',
];

export const PREPAS = ['Overtime Elite', 'Montverde Academy', 'IMG Academy', 'Prolific Prep', 'Link Academy', 'NBA Academy Africa'];

const PRENOMS_US = [
  'Jaylen', 'Marcus', 'Darius', 'Tyrese', 'Jalen', 'Cameron', 'Isaiah', 'Malik', 'Jordan', 'Trey', 'DeShawn',
  'Caleb', 'Elijah', 'Xavier', 'Bryce', 'Keon', 'Amari', 'Jaden', 'Kendall', 'Donovan', 'Terrence', 'Andre',
  'Javon', 'Cole', 'Mason', 'Tre', 'Kobe', 'Josiah', 'Micah', 'Jabari', 'Quentin', 'Desmond', 'Rashad', 'Devin',
  'Brandon', 'Tyler', 'Aiden', 'Carter', 'Ty', 'Khalil', 'Dashawn', 'Jamal', 'Zaire', 'Kam', 'Reggie', 'Jace',
  'Isaac', 'Nolan', 'Gavin', 'Landon', 'Omari', 'Dylan', 'Chase', 'Myles', 'Julian', 'Derrick', 'Cedric',
];
const NOMS_US = [
  'Johnson', 'Williams', 'Brown', 'Jackson', 'Davis', 'Harris', 'Robinson', 'Walker', 'Thompson', 'White',
  'Mitchell', 'Carter', 'Coleman', 'Simmons', 'Henderson', 'Brooks', 'Price', 'Bryant', 'Hayes', 'Reed', 'Foster',
  'Jenkins', 'Bell', 'Hunter', 'Wallace', 'Holmes', 'Grant', 'Banks', 'Freeman', 'Hollins', 'Pierce', 'Sanders',
  'Ellis', 'Gaines', 'Whitfield', 'Moody', 'Battle', 'Toney', 'Avery', 'Lockhart', 'McCray', 'Dawson', 'Fields',
  'Hairston', 'Mosley', 'Strickland', 'Tatum', 'Summers', 'Boone', 'Parrish', 'Calloway', 'Knox', 'Rivers',
];

export const ORIGINES_US: Origine = { pays: ['US'], prenoms: PRENOMS_US, noms: NOMS_US, clubs: [] };
export const ORIGINE_CANADA: Origine = { pays: ['CA'], prenoms: PRENOMS_US, noms: [...NOMS_US, 'Tremblay', 'Gagnon', 'Boucher', 'Nembhard', 'Alexander'], clubs: [] };

/** Prospects internationaux (avec leur club formateur). */
export const ORIGINES_INTER: Origine[] = [
  {
    pays: ['FR'],
    prenoms: ['Mathis', 'Noah', 'Ilan', 'Rayan', 'Théo', 'Enzo', 'Moussa', 'Bilal', 'Yanis', 'Kylian', 'Hugo', 'Lucas', 'Amadou', 'Ousmane', 'Maxime', 'Nolan', 'Sacha', 'Mamadi'],
    noms: ['Diallo', 'Traoré', 'Martin', 'Bernard', 'Dubois', 'Camara', 'Sissoko', 'Lefèvre', 'Moreau', 'Fofana', 'Girard', 'Koné', 'Mendy', 'Gomis', 'Laurent', 'Rousseau', 'Mbengue'],
    clubs: ['ASVEL', 'Paris Basketball', 'Metropolitans 92', 'AS Monaco', 'Cholet Basket', 'JL Bourg', 'Le Mans', 'Nanterre 92'],
  },
  {
    pays: ['RS'],
    prenoms: ['Nikola', 'Luka', 'Marko', 'Stefan', 'Aleksa', 'Filip', 'Vasilije', 'Dušan', 'Uroš', 'Nemanja', 'Lazar', 'Ognjen'],
    noms: ['Petrović', 'Jovanović', 'Nikolić', 'Marković', 'Đorđević', 'Stojanović', 'Ilić', 'Pavlović', 'Radović', 'Lukić', 'Vuković'],
    clubs: ['Partizan Belgrade', 'Étoile Rouge de Belgrade', 'Mega Basket', 'FMP Belgrade'],
  },
  {
    pays: ['ES'],
    prenoms: ['Pablo', 'Álvaro', 'Sergio', 'Marc', 'Izan', 'Aday', 'Juan', 'Mario', 'Rubén', 'Iker'],
    noms: ['García', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Ruiz', 'Navarro', 'Torres', 'Domínguez'],
    clubs: ['Real Madrid', 'FC Barcelone', 'Joventut Badalona', 'Valence Basket', 'Unicaja Málaga'],
  },
  {
    pays: ['DE'],
    prenoms: ['Jonas', 'Leon', 'Finn', 'Lukas', 'Moritz', 'Ben', 'Tim', 'Ariel', 'Malte'],
    noms: ['Müller', 'Schmidt', 'Wagner', 'Becker', 'Hoffmann', 'Krämer', 'Weber', 'Neumann', 'Fischer'],
    clubs: ['Ratiopharm Ulm', 'Bayern Munich', 'Alba Berlin', 'Bamberg'],
  },
  {
    pays: ['AU', 'NZ'],
    prenoms: ['Jack', 'Liam', 'Josh', 'Lachlan', 'Mitch', 'Rocco', 'Tyrese', 'Alex', 'Will'],
    noms: ['Smith', 'Wilson', 'Taylor', 'Kelly', 'Ryan', "O'Connor", 'Giddey', 'McLean', 'Hartley'],
    clubs: ['NBL Next Stars', 'Sydney Kings', 'Melbourne United', 'Perth Wildcats', 'NZ Breakers'],
  },
  {
    pays: ['SN', 'NG', 'CM', 'ML', 'CD'],
    prenoms: ['Ibrahima', 'Mamadou', 'Cheikh', 'Babacar', 'Chukwuemeka', 'Olumide', 'Ulrich', 'Joël', 'Pascal', 'Khadim', 'Emeka', 'Seydou'],
    noms: ['Ndiaye', 'Sow', 'Diop', 'Okafor', 'Adeyemi', 'Mbaye', 'Nwosu', 'Kalala', 'Embolo', 'Coulibaly', 'Okeke', 'Fall'],
    clubs: ['NBA Academy Africa', 'AS Douanes', 'Rivers Hoopers'],
  },
  {
    pays: ['BR', 'AR'],
    prenoms: ['Gabriel', 'Mateo', 'Santiago', 'Thiago', 'Lucas', 'Benjamín', 'Felipe'],
    noms: ['Silva', 'Santos', 'Oliveira', 'Gómez', 'Fernández', 'Rodrigues', 'Costa', 'Herrera'],
    clubs: ['Flamengo', 'Franca', 'Real Madrid', 'Quimsa'],
  },
  {
    pays: ['LT', 'LV', 'SI', 'HR', 'GR', 'TR'],
    prenoms: ['Matas', 'Rokas', 'Kristaps', 'Žiga', 'Ivan', 'Giannis', 'Nikos', 'Alperen', 'Emir', 'Arturs'],
    noms: ['Kazlauskas', 'Šalkauskas', 'Bertāns', 'Dragić', 'Kovačević', 'Papadopoulos', 'Kalaitzakis', 'Yılmaz', 'Demir', 'Zagars'],
    clubs: ['Žalgiris Kaunas', 'Rytas Vilnius', 'Olimpija Ljubljana', 'Cedevita', 'Panathinaïkos', 'Olympiakos', 'Fenerbahçe', 'Anadolu Efes'],
  },
];
