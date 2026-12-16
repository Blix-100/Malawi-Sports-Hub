export const SPORTS = [{ slug: 'football', name: 'Football' }, { slug: 'netball', name: 'Netball' }, { slug: 'basketball', name: 'Basketball' }, { slug: 'beach-soccer', name: 'Beach Soccer' }];
export const POSITIONS = { football: ['GK', 'DEF', 'MID', 'FWD'], netball: ['GS', 'GA', 'WA', 'C', 'WD', 'GD', 'GK'], basketball: ['PG', 'SG', 'SF', 'PF', 'C'], 'beach-soccer': ['GK', 'DEF', 'WNG', 'PIV'] };
export const STAT_FIELDS = {
  football: [['goals', 'Goals'], ['assists', 'Assists'], ['passes_completed', 'Passes completed'], ['passes_attempted', 'Passes attempted'], ['key_passes', 'Key passes'], ['tackles', 'Tackles'], ['interceptions', 'Interceptions'], ['clearances', 'Clearances'], ['blocks', 'Blocks'], ['saves', 'Saves (GK)'], ['clean_sheet', 'Clean sheet (GK, 1/0)'], ['goals_conceded', 'Goals conceded (GK)'], ['yellow_cards', 'Yellow cards'], ['red_cards', 'Red cards']],
  netball: [['goals', 'Goals scored'], ['goal_attempts', 'Goal attempts'], ['assists', 'Assists'], ['interceptions', 'Interceptions'], ['deflections', 'Deflections'], ['rebounds', 'Rebounds'], ['turnovers', 'Turnovers'], ['centre_pass_receives', 'Centre pass receives']],
  basketball: [['points', 'Points'], ['rebounds', 'Rebounds'], ['assists', 'Assists'], ['steals', 'Steals'], ['blocks', 'Blocks'], ['turnovers', 'Turnovers'], ['fgm', 'FG made'], ['fga', 'FG attempted'], ['tpm', '3PT made'], ['tpa', '3PT attempted'], ['ftm', 'FT made'], ['fta', 'FT attempted']],
  'beach-soccer': [['goals', 'Goals'], ['assists', 'Assists'], ['shots', 'Shots'], ['saves', 'Saves (GK)'], ['clean_sheet', 'Clean sheet (GK, 1/0)'], ['goals_conceded', 'Goals conceded (GK)'], ['fouls', 'Fouls'], ['defensive_contributions', 'Defensive contributions']] };
export const LEADER_KEYS = {
  football: [['goals', 'Most Goals'], ['assists', 'Most Assists'], ['passes_completed', 'Most Completed Passes'], ['clean_sheet', 'Most Clean Sheets (goalkeepers)'], ['saves', 'Most Saves']],
  netball: [['goals', 'Most Goals'], ['assists', 'Most Assists'], ['interceptions', 'Most Interceptions'], ['rebounds', 'Most Rebounds']],
  basketball: [['points', 'Most Points'], ['rebounds', 'Most Rebounds'], ['assists', 'Most Assists'], ['steals', 'Most Steals'], ['blocks', 'Most Blocks']],
  'beach-soccer': [['goals', 'Most Goals'], ['assists', 'Most Assists'], ['saves', 'Most Saves'], ['clean_sheet', 'Most Clean Sheets (goalkeepers)']] };
export const VERIFY = { official: 'Officially verified', admin_entered: 'Admin entered', unverified: 'Unverified', demo: 'Demo data' };
