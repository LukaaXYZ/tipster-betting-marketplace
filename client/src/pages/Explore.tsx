import { useState, useEffect, useRef } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BetSlipCard, { BetSlip } from "@/components/BetSlipCard";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { Flame, Trophy, TrendingUp, Star, Lock, ArrowRight, ShoppingCart, CheckCircle, TrendingUpIcon, Plus, Minus, User, ChevronDown, ChevronUp, Clock, Calendar, CalendarDays, Infinity } from "lucide-react";
import { Link } from "wouter";
import SportIcon from "@/components/SportIcon";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ScatteredBetIcons from "@/components/ScatteredBetIcons";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const trendingSlips: BetSlip[] = [
  {
    id: "t5sport",
    title: "Ultimate 5-Sport Mega Parlay",
    sports: ["football", "basketball", "hockey", "baseball", "soccer"],
    odds: 22.5,
    price: 30,
    potentialPayout: 675,
    creator: { username: "AllSportsPro", winRate: 75, rating: 5.0 },
    legsCount: 5,
    isTrending: true,
    salesCount: 67,
    matchups: [
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Toronto Maple Leafs vs Montreal Canadiens", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Yankees vs Red Sox", league: "MLB", startTime: "10:10 PM EST" },
      { event: "Manchester United vs Liverpool", league: "EPL", startTime: "11:30 AM EST" },
    ],
  },
  {
    id: "t0",
    title: "Ultimate 4-Sport Extravaganza",
    sports: ["football", "basketball", "hockey", "baseball"],
    odds: 15.8,
    price: 25,
    potentialPayout: 395,
    creator: { username: "AllSportsPro", winRate: 75, rating: 5.0 },
    legsCount: 4,
    isTrending: true,
    salesCount: 52,
    matchups: [
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Toronto Maple Leafs vs Montreal Canadiens", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Yankees vs Red Sox", league: "MLB", startTime: "10:10 PM EST" },
    ],
  },
  {
    id: "t1",
    title: "Multi-Sport Weekend Parlay",
    sports: ["football", "basketball", "soccer"],
    odds: 12.5,
    price: 20,
    potentialPayout: 250,
    creator: { username: "AllSportsPro", winRate: 75, rating: 5.0 },
    legsCount: 5,
    isTrending: true,
    salesCount: 48,
    matchups: [
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "3:30 PM EST" },
      { event: "Manchester United vs Chelsea", league: "EPL", startTime: "5:00 PM EST" },
      { event: "Phoenix Suns vs Boston Celtics", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Real Madrid vs Barcelona", league: "La Liga", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t2",
    title: "Premier League Treble",
    sports: ["soccer"],
    odds: 7.5,
    price: 15,
    potentialPayout: 112,
    creator: { username: "SoccerGuru", winRate: 72, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 35,
    matchups: [
      { event: "Arsenal vs Liverpool", league: "EPL", startTime: "12:30 PM EST" },
      { event: "Manchester City vs Tottenham", league: "EPL", startTime: "3:00 PM EST" },
      { event: "Newcastle vs Aston Villa", league: "EPL", startTime: "5:30 PM EST" },
    ],
  },
  {
    id: "t3",
    title: "Lakers & Chiefs Parlay Win",
    sports: ["basketball", "football"],
    odds: 5.2,
    price: 10,
    potentialPayout: 52,
    creator: { username: "ProTipster", winRate: 68, rating: 4.8 },
    legsCount: 2,
    isTrending: true,
    salesCount: 28,
    matchups: [
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "8:20 PM EST" },
    ],
  },
  {
    id: "t4",
    title: "NHL Multi-Game Parlay",
    sports: ["hockey"],
    odds: 6.8,
    price: 12,
    potentialPayout: 81,
    creator: { username: "IceKing", winRate: 70, rating: 4.8 },
    legsCount: 4,
    isTrending: true,
    salesCount: 22,
    matchups: [
      { event: "Toronto Maple Leafs vs Montreal Canadiens", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Edmonton Oilers vs Calgary Flames", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Boston Bruins vs New York Rangers", league: "NHL", startTime: "9:00 PM EST" },
      { event: "Tampa Bay Lightning vs Florida Panthers", league: "NHL", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t5",
    title: "NBA Triple Header",
    sports: ["basketball"],
    odds: 8.2,
    price: 18,
    potentialPayout: 147,
    creator: { username: "HoopsExpert", winRate: 73, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 31,
    matchups: [
      { event: "Milwaukee Bucks vs Brooklyn Nets", league: "NBA", startTime: "6:00 PM EST" },
      { event: "Dallas Mavericks vs LA Clippers", league: "NBA", startTime: "8:30 PM EST" },
      { event: "Miami Heat vs Philadelphia 76ers", league: "NBA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t6",
    title: "College Football Parlay",
    sports: ["football"],
    odds: 9.5,
    price: 16,
    potentialPayout: 152,
    creator: { username: "CollegePro", winRate: 69, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 19,
    matchups: [
      { event: "Alabama vs Georgia", league: "NCAA", startTime: "12:00 PM EST" },
      { event: "Ohio State vs Michigan", league: "NCAA", startTime: "3:30 PM EST" },
      { event: "USC vs Notre Dame", league: "NCAA", startTime: "7:00 PM EST" },
      { event: "Texas vs Oklahoma", league: "NCAA", startTime: "8:00 PM EST" },
    ],
  },
  {
    id: "t7",
    title: "MLB Power Picks",
    sports: ["baseball"],
    odds: 6.3,
    price: 14,
    potentialPayout: 88,
    creator: { username: "BaseballKing", winRate: 71, rating: 4.8 },
    legsCount: 3,
    isTrending: true,
    salesCount: 17,
    matchups: [
      { event: "Yankees vs Red Sox", league: "MLB", startTime: "7:05 PM EST" },
      { event: "Dodgers vs Giants", league: "MLB", startTime: "9:40 PM EST" },
      { event: "Astros vs Rangers", league: "MLB", startTime: "10:05 PM EST" },
    ],
  },
  {
    id: "t8",
    title: "Tennis Grand Slam Picks",
    sports: ["tennis"],
    odds: 4.8,
    price: 11,
    potentialPayout: 52,
    creator: { username: "TennisAce", winRate: 74, rating: 4.9 },
    legsCount: 2,
    isTrending: true,
    salesCount: 15,
    matchups: [
      { event: "Djokovic vs Alcaraz", league: "ATP", startTime: "2:00 PM EST" },
      { event: "Swiatek vs Sabalenka", league: "WTA", startTime: "4:30 PM EST" },
    ],
  },
  {
    id: "t9",
    title: "NHL Weekend Special",
    sports: ["hockey"],
    odds: 7.1,
    price: 13,
    potentialPayout: 92,
    creator: { username: "HockeyPro", winRate: 67, rating: 4.7 },
    legsCount: 3,
    isTrending: true,
    salesCount: 14,
    matchups: [
      { event: "Avalanche vs Kraken", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Devils vs Islanders", league: "NHL", startTime: "8:30 PM EST" },
      { event: "Stars vs Wild", league: "NHL", startTime: "9:00 PM EST" },
    ],
  },
  {
    id: "t10",
    title: "European Soccer Combo",
    sports: ["soccer"],
    odds: 8.9,
    price: 17,
    potentialPayout: 151,
    creator: { username: "FootballWiz", winRate: 70, rating: 4.8 },
    legsCount: 4,
    isTrending: true,
    salesCount: 21,
    matchups: [
      { event: "Bayern Munich vs Dortmund", league: "Bundesliga", startTime: "12:30 PM EST" },
      { event: "Juventus vs AC Milan", league: "Serie A", startTime: "2:45 PM EST" },
      { event: "PSG vs Marseille", league: "Ligue 1", startTime: "3:00 PM EST" },
      { event: "Barcelona vs Atletico Madrid", league: "La Liga", startTime: "4:00 PM EST" },
    ],
  },
  {
    id: "t11",
    title: "NBA Monday Night Special",
    sports: ["basketball"],
    odds: 5.5,
    price: 12,
    potentialPayout: 66,
    creator: { username: "BballGuru", winRate: 72, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 18,
    matchups: [
      { event: "Warriors vs Suns", league: "NBA", startTime: "7:00 PM EST" },
      { event: "Nuggets vs Lakers", league: "NBA", startTime: "9:00 PM EST" },
      { event: "Celtics vs Heat", league: "NBA", startTime: "10:30 PM EST" },
    ],
  },
  {
    id: "t12",
    title: "NFL Sunday Picks",
    sports: ["football"],
    odds: 6.9,
    price: 15,
    potentialPayout: 103,
    creator: { username: "NFLInsider", winRate: 69, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 16,
    matchups: [
      { event: "Cowboys vs Eagles", league: "NFL", startTime: "1:00 PM EST" },
      { event: "49ers vs Seahawks", league: "NFL", startTime: "4:05 PM EST" },
      { event: "Bills vs Dolphins", league: "NFL", startTime: "4:25 PM EST" },
      { event: "Packers vs Vikings", league: "NFL", startTime: "8:20 PM EST" },
    ],
  },
  {
    id: "t13",
    title: "Champions League Special",
    sports: ["soccer"],
    odds: 10.2,
    price: 22,
    potentialPayout: 224,
    creator: { username: "UCLExpert", winRate: 71, rating: 4.8 },
    legsCount: 5,
    isTrending: true,
    salesCount: 25,
    matchups: [
      { event: "Real Madrid vs Manchester City", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Bayern Munich vs PSG", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Liverpool vs Barcelona", league: "UCL", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "t14",
    title: "NBA West Coast Action",
    sports: ["basketball"],
    odds: 4.5,
    price: 9,
    potentialPayout: 40,
    creator: { username: "WestCoastBets", winRate: 66, rating: 4.6 },
    legsCount: 2,
    isTrending: true,
    salesCount: 12,
    matchups: [
      { event: "Lakers vs Clippers", league: "NBA", startTime: "9:30 PM EST" },
      { event: "Warriors vs Kings", league: "NBA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t15",
    title: "Baseball Playoff Special",
    sports: ["baseball"],
    odds: 7.8,
    price: 16,
    potentialPayout: 124,
    creator: { username: "PlayoffPicks", winRate: 70, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 20,
    matchups: [
      { event: "Yankees vs Astros", league: "MLB", startTime: "7:07 PM EST" },
      { event: "Dodgers vs Braves", league: "MLB", startTime: "8:08 PM EST" },
      { event: "Phillies vs Padres", league: "MLB", startTime: "9:05 PM EST" },
    ],
  },
  {
    id: "t16",
    title: "Tennis Masters Combo",
    sports: ["tennis"],
    odds: 5.9,
    price: 13,
    potentialPayout: 76,
    creator: { username: "CourtMaster", winRate: 73, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 11,
    matchups: [
      { event: "Nadal vs Medvedev", league: "ATP", startTime: "11:00 AM EST" },
      { event: "Tsitsipas vs Rublev", league: "ATP", startTime: "2:00 PM EST" },
    ],
  },
  {
    id: "t17",
    title: "Hockey Hat Trick",
    sports: ["hockey"],
    odds: 6.4,
    price: 14,
    potentialPayout: 89,
    creator: { username: "PuckMaster", winRate: 68, rating: 4.7 },
    legsCount: 3,
    isTrending: true,
    salesCount: 13,
    matchups: [
      { event: "Penguins vs Capitals", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Blackhawks vs Blues", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Canucks vs Flames", league: "NHL", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t18",
    title: "College Basketball Action",
    sports: ["basketball"],
    odds: 8.7,
    price: 17,
    potentialPayout: 147,
    creator: { username: "MarchMadness", winRate: 67, rating: 4.6 },
    legsCount: 4,
    isTrending: true,
    salesCount: 15,
    matchups: [
      { event: "Duke vs UNC", league: "NCAA", startTime: "6:00 PM EST" },
      { event: "Kansas vs Kentucky", league: "NCAA", startTime: "8:00 PM EST" },
      { event: "Gonzaga vs UCLA", league: "NCAA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t19",
    title: "Sunday NFL Primetime",
    sports: ["football"],
    odds: 5.7,
    price: 11,
    potentialPayout: 62,
    creator: { username: "SundayPicks", winRate: 71, rating: 4.8 },
    legsCount: 3,
    isTrending: true,
    salesCount: 19,
    matchups: [
      { event: "Ravens vs Bengals", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Chargers vs Raiders", league: "NFL", startTime: "4:05 PM EST" },
    ],
  },
  {
    id: "t20",
    title: "International Soccer Mix",
    sports: ["soccer"],
    odds: 9.3,
    price: 19,
    potentialPayout: 176,
    creator: { username: "GlobalGoals", winRate: 69, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 17,
    matchups: [
      { event: "Brazil vs Argentina", league: "International", startTime: "2:00 PM EST" },
      { event: "France vs Germany", league: "International", startTime: "2:45 PM EST" },
      { event: "Spain vs Italy", league: "International", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "t21",
    title: "NBA East Showdown",
    sports: ["basketball"],
    odds: 6.1,
    price: 12,
    potentialPayout: 73,
    creator: { username: "EasternConf", winRate: 70, rating: 4.8 },
    legsCount: 3,
    isTrending: true,
    salesCount: 14,
    matchups: [
      { event: "Bucks vs 76ers", league: "NBA", startTime: "6:00 PM EST" },
      { event: "Celtics vs Nets", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Knicks vs Hawks", league: "NBA", startTime: "9:00 PM EST" },
    ],
  },
  {
    id: "t22",
    title: "Friday Night Football",
    sports: ["football"],
    odds: 7.4,
    price: 15,
    potentialPayout: 111,
    creator: { username: "FridayNights", winRate: 68, rating: 4.6 },
    legsCount: 4,
    isTrending: true,
    salesCount: 16,
    matchups: [
      { event: "Chiefs vs Broncos", league: "NFL", startTime: "8:15 PM EST" },
      { event: "Raiders vs Chargers", league: "NFL", startTime: "8:15 PM EST" },
      { event: "Steelers vs Browns", league: "NFL", startTime: "8:15 PM EST" },
    ],
  },
  {
    id: "t23",
    title: "World Series Predictions",
    sports: ["baseball"],
    odds: 5.3,
    price: 10,
    potentialPayout: 53,
    creator: { username: "OctoberHero", winRate: 72, rating: 4.9 },
    legsCount: 2,
    isTrending: true,
    salesCount: 21,
    matchups: [
      { event: "Game 1: Home Team", league: "MLB", startTime: "8:03 PM EST" },
      { event: "Game 2: Away Team", league: "MLB", startTime: "8:03 PM EST" },
    ],
  },
  {
    id: "t24",
    title: "Premier League Weekend",
    sports: ["soccer"],
    odds: 8.1,
    price: 16,
    potentialPayout: 129,
    creator: { username: "EPLPro", winRate: 71, rating: 4.8 },
    legsCount: 4,
    isTrending: true,
    salesCount: 18,
    matchups: [
      { event: "Liverpool vs Manchester United", league: "EPL", startTime: "7:30 AM EST" },
      { event: "Arsenal vs Chelsea", league: "EPL", startTime: "10:00 AM EST" },
      { event: "Tottenham vs West Ham", league: "EPL", startTime: "12:30 PM EST" },
      { event: "Newcastle vs Brighton", league: "EPL", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "t25",
    title: "Elite Premier League Special",
    sports: ["football"],
    odds: 6.3,
    price: 10,
    potentialPayout: 63,
    creator: { username: "EliteTips", winRate: 67, rating: 4.7 },
    legsCount: 3,
    isTrending: false,
    salesCount: 22,
    matchups: [
      { event: "Southampton vs Brighton", league: "EPL", startTime: "2:30 PM EST" },
      { event: "Arsenal vs Chelsea", league: "EPL", startTime: "4:00 PM EST" },
      { event: "Liverpool vs Man City", league: "EPL", startTime: "6:30 PM EST" },
    ],
  },
  {
    id: "bm1",
    title: "BetMaster's NFL Special",
    sports: ["football"],
    odds: 4.2,
    price: 12,
    potentialPayout: 50,
    creator: { username: "BetMaster", winRate: 72, rating: 5.0 },
    legsCount: 3,
    isTrending: false,
    salesCount: 42,
    matchups: [
      { event: "Patriots vs Jets", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Rams vs Cardinals", league: "NFL", startTime: "4:05 PM EST" },
      { event: "Saints vs Falcons", league: "NFL", startTime: "4:25 PM EST" },
    ],
  },
  {
    id: "bm2",
    title: "BetMaster's NBA Pick",
    sports: ["basketball"],
    odds: 3.8,
    price: 10,
    potentialPayout: 38,
    creator: { username: "BetMaster", winRate: 72, rating: 5.0 },
    legsCount: 2,
    isTrending: false,
    salesCount: 35,
    matchups: [
      { event: "Cavs vs Raptors", league: "NBA", startTime: "7:00 PM EST" },
      { event: "Bulls vs Pacers", league: "NBA", startTime: "8:00 PM EST" },
    ],
  },
  {
    id: "pp1",
    title: "ProPredictor's Soccer Combo",
    sports: ["soccer"],
    odds: 5.1,
    price: 14,
    potentialPayout: 71,
    creator: { username: "ProPredictor", winRate: 68, rating: 4.9 },
    legsCount: 3,
    isTrending: false,
    salesCount: 38,
    matchups: [
      { event: "Inter Milan vs Napoli", league: "Serie A", startTime: "12:00 PM EST" },
      { event: "Sevilla vs Valencia", league: "La Liga", startTime: "3:00 PM EST" },
      { event: "Monaco vs Lyon", league: "Ligue 1", startTime: "4:00 PM EST" },
    ],
  },
  {
    id: "pp2",
    title: "ProPredictor's Champions League",
    sports: ["soccer"],
    odds: 6.2,
    price: 18,
    potentialPayout: 111,
    creator: { username: "ProPredictor", winRate: 68, rating: 4.9 },
    legsCount: 4,
    isTrending: false,
    salesCount: 29,
    matchups: [
      { event: "Chelsea vs AC Milan", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Atletico Madrid vs Porto", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Inter Milan vs Barcelona", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Juventus vs PSG", league: "UCL", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "og1",
    title: "OddsGuru's Multi-Sport",
    sports: ["basketball", "football", "baseball"],
    odds: 6.8,
    price: 16,
    potentialPayout: 108,
    creator: { username: "OddsGuru", winRate: 65, rating: 4.8 },
    legsCount: 5,
    isTrending: false,
    salesCount: 31,
    matchups: [
      { event: "Spurs vs Grizzlies", league: "NBA", startTime: "6:00 PM EST" },
      { event: "Titans vs Jaguars", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Cubs vs Cardinals", league: "MLB", startTime: "7:05 PM EST" },
      { event: "Mets vs Marlins", league: "MLB", startTime: "7:10 PM EST" },
      { event: "Thunder vs Pelicans", league: "NBA", startTime: "8:00 PM EST" },
    ],
  },
  {
    id: "ss1",
    title: "SportsSage's Baseball Bundle",
    sports: ["baseball"],
    odds: 3.9,
    price: 11,
    potentialPayout: 42,
    creator: { username: "SportsSage", winRate: 71, rating: 4.9 },
    legsCount: 3,
    isTrending: false,
    salesCount: 27,
    matchups: [
      { event: "Red Sox vs Blue Jays", league: "MLB", startTime: "7:05 PM EST" },
      { event: "Twins vs White Sox", league: "MLB", startTime: "7:10 PM EST" },
      { event: "Mariners vs Angels", league: "MLB", startTime: "9:38 PM EST" },
    ],
  },
  {
    id: "tk1",
    title: "TipKing's Hockey Special",
    sports: ["hockey"],
    odds: 5.5,
    price: 13,
    potentialPayout: 71,
    creator: { username: "TipKing", winRate: 64, rating: 4.7 },
    legsCount: 4,
    isTrending: false,
    salesCount: 24,
    matchups: [
      { event: "Kings vs Ducks", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Panthers vs Lightning", league: "NHL", startTime: "7:30 PM EST" },
      { event: "Hurricanes vs Blue Jackets", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Jets vs Senators", league: "NHL", startTime: "8:30 PM EST" },
    ],
  },
  {
    id: "bg1",
    title: "BetGenius's Basketball Mix",
    sports: ["basketball"],
    odds: 4.8,
    price: 12,
    potentialPayout: 57,
    creator: { username: "BetGenius", winRate: 69, rating: 4.8 },
    legsCount: 3,
    isTrending: false,
    salesCount: 33,
    matchups: [
      { event: "Wizards vs Hornets", league: "NBA", startTime: "7:00 PM EST" },
      { event: "Magic vs Pistons", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Rockets vs Trail Blazers", league: "NBA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "ws1",
    title: "WinStreak's Football Parlay",
    sports: ["football"],
    odds: 4.5,
    price: 10,
    potentialPayout: 45,
    creator: { username: "WinStreak", winRate: 66, rating: 4.6 },
    legsCount: 2,
    isTrending: false,
    salesCount: 19,
    matchups: [
      { event: "Commanders vs Giants", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Panthers vs Buccaneers", league: "NFL", startTime: "4:05 PM EST" },
    ],
  },
  {
    id: "bb1",
    title: "BetBoss's Soccer Selection",
    sports: ["soccer"],
    odds: 5.8,
    price: 15,
    potentialPayout: 87,
    creator: { username: "BetBoss", winRate: 70, rating: 4.8 },
    legsCount: 3,
    isTrending: false,
    salesCount: 26,
    matchups: [
      { event: "Ajax vs Feyenoord", league: "Eredivisie", startTime: "12:30 PM EST" },
      { event: "Celtic vs Rangers", league: "Scottish Prem", startTime: "7:30 AM EST" },
      { event: "Benfica vs Porto", league: "Primeira Liga", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "ok1",
    title: "OddsKing's Tennis Picks",
    sports: ["tennis"],
    odds: 6.2,
    price: 14,
    potentialPayout: 86,
    creator: { username: "OddsKing", winRate: 63, rating: 4.6 },
    legsCount: 3,
    isTrending: false,
    salesCount: 22,
    matchups: [
      { event: "Zverev vs Ruud", league: "ATP", startTime: "10:00 AM EST" },
      { event: "Fritz vs Sinner", league: "ATP", startTime: "12:00 PM EST" },
      { event: "Pegula vs Rybakina", league: "WTA", startTime: "2:00 PM EST" },
    ],
  },
  {
    id: "sb1",
    title: "SmartBets's NBA Action",
    sports: ["basketball"],
    odds: 4.9,
    price: 11,
    potentialPayout: 53,
    creator: { username: "SmartBets", winRate: 67, rating: 4.7 },
    legsCount: 3,
    isTrending: false,
    salesCount: 28,
    matchups: [
      { event: "Jazz vs Timberwolves", league: "NBA", startTime: "8:00 PM EST" },
      { event: "Clippers vs Mavericks", league: "NBA", startTime: "8:30 PM EST" },
      { event: "Hawks vs Knicks", league: "NBA", startTime: "7:30 PM EST" },
    ],
  },
  {
    id: "pp3",
    title: "ParleyPro's Football Friday",
    sports: ["football"],
    odds: 5.6,
    price: 13,
    potentialPayout: 72,
    creator: { username: "ParleyPro", winRate: 64, rating: 4.6 },
    legsCount: 3,
    isTrending: false,
    salesCount: 20,
    matchups: [
      { event: "Texans vs Colts", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Cardinals vs Seahawks", league: "NFL", startTime: "4:25 PM EST" },
      { event: "Vikings vs Lions", league: "NFL", startTime: "1:00 PM EST" },
    ],
  },
  {
    id: "ct1",
    title: "ChampTips's Hockey Hit",
    sports: ["hockey"],
    odds: 4.3,
    price: 9,
    potentialPayout: 38,
    creator: { username: "ChampTips", winRate: 69, rating: 4.7 },
    legsCount: 2,
    isTrending: false,
    salesCount: 18,
    matchups: [
      { event: "Predators vs Coyotes", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Sharks vs Golden Knights", league: "NHL", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "gp1",
    title: "GoldenPick's Baseball Special",
    sports: ["baseball"],
    odds: 5.4,
    price: 12,
    potentialPayout: 64,
    creator: { username: "GoldenPick", winRate: 62, rating: 4.5 },
    legsCount: 3,
    isTrending: false,
    salesCount: 21,
    matchups: [
      { event: "Tigers vs Royals", league: "MLB", startTime: "7:10 PM EST" },
      { event: "Pirates vs Reds", league: "MLB", startTime: "6:40 PM EST" },
      { event: "Athletics vs Rockies", league: "MLB", startTime: "8:40 PM EST" },
    ],
  },
];

const weeklyLeaderboard = [
  { rank: 1, username: "AllSportsPro", winRate: 75, avgOdds: 7.2, totalSlips: 12, profit: 890 },
  { rank: 2, username: "SportsSage", winRate: 71, avgOdds: 3.9, totalSlips: 15, profit: 780 },
  { rank: 3, username: "BetMaster", winRate: 72, avgOdds: 4.2, totalSlips: 18, profit: 720 },
  { rank: 4, username: "BetBoss", winRate: 70, avgOdds: 5.8, totalSlips: 14, profit: 650 },
  { rank: 5, username: "ChampTips", winRate: 69, avgOdds: 4.3, totalSlips: 16, profit: 580 },
  { rank: 6, username: "BetGenius", winRate: 69, avgOdds: 4.8, totalSlips: 11, profit: 540 },
  { rank: 7, username: "ProTipster", winRate: 68, avgOdds: 5.2, totalSlips: 13, profit: 490 },
  { rank: 8, username: "ProPredictor", winRate: 68, avgOdds: 5.1, totalSlips: 10, profit: 450 },
  { rank: 9, username: "SmartBets", winRate: 67, avgOdds: 4.9, totalSlips: 14, profit: 420 },
  { rank: 10, username: "WinStreak", winRate: 66, avgOdds: 4.5, totalSlips: 12, profit: 380 },
  { rank: 11, username: "OddsGuru", winRate: 65, avgOdds: 6.8, totalSlips: 9, profit: 360 },
  { rank: 12, username: "AceTipper", winRate: 65, avgOdds: 4.7, totalSlips: 11, profit: 340 },
  { rank: 13, username: "TipKing", winRate: 64, avgOdds: 5.5, totalSlips: 13, profit: 320 },
  { rank: 14, username: "ParleyPro", winRate: 64, avgOdds: 5.6, totalSlips: 10, profit: 290 },
  { rank: 15, username: "OddsKing", winRate: 63, avgOdds: 6.2, totalSlips: 8, profit: 270 },
  { rank: 16, username: "GoldenPick", winRate: 62, avgOdds: 5.4, totalSlips: 12, profit: 250 },
  { rank: 17, username: "IceKing", winRate: 70, avgOdds: 4.6, totalSlips: 8, profit: 230 },
  { rank: 18, username: "HOHoopsExpert", winRate: 73, avgOdds: 5.8, totalSlips: 0, profit: 0 },
];

const monthlyLeaderboard = [
  { rank: 1, username: "BetMaster", winRate: 72, avgOdds: 4.2, totalSlips: 52, profit: 3200 },
  { rank: 2, username: "AllSportsPro", winRate: 75, avgOdds: 7.2, totalSlips: 48, profit: 2950 },
  { rank: 3, username: "SportsSage", winRate: 71, avgOdds: 3.9, totalSlips: 56, profit: 2740 },
  { rank: 4, username: "ProPredictor", winRate: 68, avgOdds: 5.1, totalSlips: 49, profit: 2580 },
  { rank: 5, username: "ChampTips", winRate: 69, avgOdds: 4.3, totalSlips: 45, profit: 2420 },
  { rank: 6, username: "BetGenius", winRate: 69, avgOdds: 4.8, totalSlips: 42, profit: 2180 },
  { rank: 7, username: "BetBoss", winRate: 70, avgOdds: 5.8, totalSlips: 51, profit: 2050 },
  { rank: 8, username: "ProTipster", winRate: 68, avgOdds: 5.2, totalSlips: 44, profit: 1920 },
  { rank: 9, username: "OddsGuru", winRate: 65, avgOdds: 6.8, totalSlips: 38, profit: 1780 },
  { rank: 10, username: "SmartBets", winRate: 67, avgOdds: 4.9, totalSlips: 47, profit: 1650 },
  { rank: 11, username: "WinStreak", winRate: 66, avgOdds: 4.5, totalSlips: 43, profit: 1540 },
  { rank: 12, username: "TipKing", winRate: 64, avgOdds: 5.5, totalSlips: 41, profit: 1430 },
  { rank: 13, username: "AceTipper", winRate: 65, avgOdds: 4.7, totalSlips: 39, profit: 1320 },
  { rank: 14, username: "ParleyPro", winRate: 64, avgOdds: 5.6, totalSlips: 37, profit: 1210 },
  { rank: 15, username: "OddsKing", winRate: 63, avgOdds: 6.2, totalSlips: 35, profit: 1120 },
  { rank: 16, username: "GoldenPick", winRate: 62, avgOdds: 5.4, totalSlips: 40, profit: 1050 },
];

const ytdLeaderboard = [
  { rank: 1, username: "BetMaster", winRate: 72, avgOdds: 4.2, totalSlips: 189, profit: 9850 },
  { rank: 2, username: "ProPredictor", winRate: 68, avgOdds: 5.1, totalSlips: 165, profit: 8640 },
  { rank: 3, username: "AllSportsPro", winRate: 75, avgOdds: 7.2, totalSlips: 142, profit: 7920 },
  { rank: 4, username: "OddsGuru", winRate: 65, avgOdds: 6.8, totalSlips: 198, profit: 7450 },
  { rank: 5, username: "SportsSage", winRate: 71, avgOdds: 3.9, totalSlips: 134, profit: 6780 },
  { rank: 6, username: "TipKing", winRate: 64, avgOdds: 5.5, totalSlips: 156, profit: 5920 },
  { rank: 7, username: "BetGenius", winRate: 69, avgOdds: 4.8, totalSlips: 128, profit: 5340 },
  { rank: 8, username: "BetBoss", winRate: 70, avgOdds: 5.8, totalSlips: 145, profit: 4780 },
  { rank: 9, username: "ProTipster", winRate: 68, avgOdds: 5.2, totalSlips: 137, profit: 4420 },
  { rank: 10, username: "SmartBets", winRate: 67, avgOdds: 4.9, totalSlips: 149, profit: 3950 },
  { rank: 11, username: "WinStreak", winRate: 66, avgOdds: 4.5, totalSlips: 124, profit: 3680 },
  { rank: 12, username: "ChampTips", winRate: 69, avgOdds: 4.3, totalSlips: 116, profit: 3420 },
  { rank: 13, username: "ParleyPro", winRate: 64, avgOdds: 5.6, totalSlips: 132, profit: 3180 },
  { rank: 14, username: "OddsKing", winRate: 63, avgOdds: 6.2, totalSlips: 121, profit: 2940 },
  { rank: 15, username: "GoldenPick", winRate: 62, avgOdds: 5.4, totalSlips: 139, profit: 2750 },
  { rank: 16, username: "AceTipper", winRate: 65, avgOdds: 4.7, totalSlips: 127, profit: 2580 },
];

const allTimeLeaderboard = [
  { rank: 1, username: "BetMaster", winRate: 72, avgOdds: 4.2, totalSlips: 234, profit: 12450 },
  { rank: 2, username: "ProPredictor", winRate: 68, avgOdds: 5.1, totalSlips: 198, profit: 10230 },
  { rank: 3, username: "OddsGuru", winRate: 65, avgOdds: 6.8, totalSlips: 276, profit: 8920 },
  { rank: 4, username: "SportsSage", winRate: 71, avgOdds: 3.9, totalSlips: 156, profit: 7840 },
  { rank: 5, username: "AllSportsPro", winRate: 75, avgOdds: 7.2, totalSlips: 145, profit: 8200 },
  { rank: 6, username: "TipKing", winRate: 64, avgOdds: 5.5, totalSlips: 189, profit: 6550 },
  { rank: 7, username: "BetGenius", winRate: 69, avgOdds: 4.8, totalSlips: 145, profit: 5920 },
  { rank: 8, username: "ProTipster", winRate: 68, avgOdds: 5.2, totalSlips: 156, profit: 4890 },
  { rank: 9, username: "WinStreak", winRate: 66, avgOdds: 4.5, totalSlips: 142, profit: 4320 },
  { rank: 10, username: "BetBoss", winRate: 70, avgOdds: 5.8, totalSlips: 178, profit: 4150 },
  { rank: 11, username: "OddsKing", winRate: 63, avgOdds: 6.2, totalSlips: 134, profit: 3890 },
  { rank: 12, username: "SmartBets", winRate: 67, avgOdds: 4.9, totalSlips: 165, profit: 3740 },
  { rank: 13, username: "ParleyPro", winRate: 64, avgOdds: 5.6, totalSlips: 147, profit: 3520 },
  { rank: 14, username: "ChampTips", winRate: 69, avgOdds: 4.3, totalSlips: 129, profit: 3390 },
  { rank: 15, username: "GoldenPick", winRate: 62, avgOdds: 5.4, totalSlips: 156, profit: 3210 },
  { rank: 16, username: "AceTipper", winRate: 65, avgOdds: 4.7, totalSlips: 138, profit: 3050 },
];

function CompactSlipCard({ slip }: { slip: BetSlip }) {
  const getSportPills = (sports: string[]) => {
    const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);
    const counts: { [key: string]: number } = {};
    sports.forEach(sport => {
      counts[sport] = (counts[sport] || 0) + 1;
    });
    const entries = Object.entries(counts);
    const maxToShow = 4;
    const visibleEntries = entries.slice(0, maxToShow);
    const extraCount = entries.length - maxToShow;
    
    const pills = visibleEntries.map(([sport, count], idx) => (
      <span 
        key={idx}
        className="inline-block px-2 py-0.5 text-[10px] font-medium bg-muted/80 text-muted-foreground rounded-full"
      >
        {count > 1 ? `${capitalize(sport)} (${count})` : capitalize(sport)}
      </span>
    ));
    
    // Add "+X" pill if there are more than 4 sports
    if (extraCount > 0) {
      pills.push(
        <span 
          key="extra"
          className="inline-block px-2 py-0.5 text-[10px] font-medium bg-muted/80 text-muted-foreground rounded-full"
        >
          +{extraCount}
        </span>
      );
    }
    
    // Smart layout based on count
    if (pills.length === 3) {
      return (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex gap-1">{pills[0]}{pills[1]}</div>
          <div>{pills[2]}</div>
        </div>
      );
    }
    if (pills.length === 4) {
      return (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex gap-1">{pills[0]}{pills[1]}</div>
          <div className="flex gap-1">{pills[2]}{pills[3]}</div>
        </div>
      );
    }
    if (pills.length === 5) {
      // This happens when we have 4 sports + "+X" pill
      return (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex gap-1">{pills[0]}{pills[1]}</div>
          <div className="flex gap-1">{pills[2]}{pills[3]}{pills[4]}</div>
        </div>
      );
    }
    // For 1, 2 items, single row centered
    return <div className="flex flex-wrap gap-1 justify-center">{pills}</div>;
  };

  return (
    <Card 
      className="hover-elevate border-primary h-full flex flex-col"
      data-testid={`card-slip-${slip.id}`}
    >
      <CardContent className="p-4 flex flex-col flex-1 gap-3">
        {/* Creator Header */}
        <div className="flex items-center gap-2">
          <Avatar className="h-10 w-10">
            <AvatarFallback className="text-sm bg-primary text-[rgba(24,24,27,0.8)]">
              {slip.creator.username.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" data-testid={`text-creator-${slip.id}`}>
              {slip.creator.username}
            </p>
          </div>
        </div>

        {/* Dashed Box - Leg Info */}
        <div className="border border-muted/60 bg-muted/20 rounded-lg p-4 text-center flex-1 flex flex-col min-h-[120px]">
          <div>
            <h3 className="text-lg font-semibold mb-1">
              {slip.legsCount} Leg{slip.legsCount !== 1 ? 's' : ''}
            </h3>
            {getSportPills(slip.sports)}
          </div>
          <p className="text-xs italic text-muted-foreground mt-auto pt-2">
            Purchase to reveal selections
          </p>
        </div>

        {/* Bottom Section - Odds + Button */}
        <div className="space-y-3">
          {/* Combined Odds */}
          <div>
            <p className="text-xs text-muted-foreground mb-1">Combined Odds</p>
            <p className="text-2xl font-bold text-foreground" data-testid={`text-odds-${slip.id}`}>
              {slip.odds}x
            </p>
          </div>

          {/* Purchase Button - styled as button but using div to avoid nesting issues */}
          <div 
            className="w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 h-9 px-4 py-2 hover-elevate active-elevate-2"
            data-testid={`button-buy-${slip.id}`}
          >
            <ShoppingCart className="h-4 w-4" />
            Buy $10
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Explore() {
  const [selectedSlip, setSelectedSlip] = useState<BetSlip | null>(null);
  const [showAllLeaders, setShowAllLeaders] = useState(false);
  const [visibleSlipRows, setVisibleSlipRows] = useState(1);
  const [selectedTipster, setSelectedTipster] = useState<typeof weeklyLeaderboard[0] | null>(null);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  const [slipBeforeProfile, setSlipBeforeProfile] = useState<BetSlip | null>(null);
  const [timePeriod, setTimePeriod] = useState<"weekly" | "monthly" | "ytd" | "all">("weekly");
  const [bottomView, setBottomView] = useState<"trending" | "leaderboard">("trending");
  const scrollPositionRef = useRef<number>(0);
  
  // Track scroll position continuously
  useEffect(() => {
    const handleScroll = () => {
      const currentScroll = window.scrollY || document.documentElement.scrollTop || window.pageYOffset;
      scrollPositionRef.current = currentScroll;
      console.log('[Scroll Tracking] Current position:', currentScroll);
    };
    
    // Start tracking immediately
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Capture initial position after a brief delay to ensure DOM is ready
    setTimeout(() => {
      handleScroll();
    }, 100);
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);
  
  // Function to handle opening a slip from scattered icons
  const handleOpenSlipFromScattered = (slip: BetSlip, event?: React.MouseEvent) => {
    // Use the already saved scroll position
    console.log('[Scattered Icon Click] Using saved scroll position:', scrollPositionRef.current);
    
    // Prevent any default scroll behavior
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    setSelectedSlip(slip);
  };
  
  // Prevent scroll jumping when dialog opens/closes
  useEffect(() => {
    if (selectedSlip && !isProfileDialogOpen) {
      // Apply fixed positioning to body to prevent scroll
      const savedScrollY = scrollPositionRef.current;
      console.log('[Dialog Open] Using saved scroll position:', savedScrollY);
      
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.width = '100%';
      
      return () => {
        // Restore scroll position when dialog closes
        console.log('[Dialog Close] Restoring scroll to:', savedScrollY);
        
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        
        window.scrollTo(0, savedScrollY);
      };
    }
  }, [selectedSlip, isProfileDialogOpen]);
  
  const getUserBetSlips = (username: string): BetSlip[] => {
    return trendingSlips.filter(slip => slip.creator.username === username);
  };

  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1: return "from-yellow-400 to-yellow-600";
      case 2: return "from-gray-300 to-gray-500";
      case 3: return "from-amber-500 to-amber-700";
      default: return "from-primary/20 to-primary/40";
    }
  };

  const getLeaderboardData = () => {
    switch (timePeriod) {
      case "weekly": return weeklyLeaderboard;
      case "monthly": return monthlyLeaderboard;
      case "ytd": return ytdLeaderboard;
      case "all": return allTimeLeaderboard;
      default: return weeklyLeaderboard;
    }
  };

  const leaderboardData = getLeaderboardData();
  const displayedLeaders = showAllLeaders ? leaderboardData : leaderboardData.slice(0, 8);
  const slipsPerRow = 6;
  const displayedSlips = trendingSlips.slice(0, visibleSlipRows * slipsPerRow);
  const hasMoreSlips = displayedSlips.length < trendingSlips.length;

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1">
        {/* Value Proposition Section */}
        <section className="bg-background py-16 relative">
          <div className="container mx-auto px-4 text-center relative z-10">
            <Badge className="mx-auto bg-primary text-[rgba(24,24,27,0.8)] border-primary mb-6">
              Risk-Free Betting Tips
            </Badge>
            
            <h1 className="text-3xl md:text-5xl font-bold mb-4 max-w-3xl mx-auto">
              Never Pay for a Losing Bet Slip Again
            </h1>
            
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
              Buy expert predictions with auto-refund on losses, or earn by sharing your winning tips.
            </p>
            
            <div className="flex flex-wrap gap-8 justify-center pt-4">
              <div>
                <p className="text-3xl font-bold text-foreground">10,000+</p>
                <p className="text-sm text-muted-foreground">Successful Slips</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-foreground">$250K+</p>
                <p className="text-sm text-muted-foreground">Total Payouts</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-foreground">500+</p>
                <p className="text-sm text-muted-foreground">Active Tipsters</p>
              </div>
            </div>
          </div>
          
          {/* Scattered Bet Icons */}
          <ScatteredBetIcons 
            slips={trendingSlips} 
            onIconClick={handleOpenSlipFromScattered}
          />
        </section>

        {/* Toggle Switch for Trending/Leaderboard */}
        <section className="bg-background border-b">
          <div className="container mx-auto px-4 py-12">
            {/* View Toggle */}
            <div className="flex justify-center mb-8">
              <Tabs value={bottomView} onValueChange={(value) => setBottomView(value as "trending" | "leaderboard")}>
                <TabsList className="grid grid-cols-2 w-full sm:w-[400px] p-0 h-auto bg-muted overflow-hidden rounded-lg">
                  <TabsTrigger 
                    value="trending" 
                    data-testid="tab-trending"
                    className="data-[state=active]:bg-[#E1F33F] data-[state=active]:text-[rgba(24,24,27,0.8)] data-[state=active]:shadow-none rounded-none rounded-l-lg py-3 px-4"
                  >
                    <Flame className="h-4 w-4 mr-1 sm:mr-2 flex-shrink-0" />
                    <span className="text-sm sm:text-base font-medium">Trending Slips</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    value="leaderboard" 
                    data-testid="tab-leaderboard"
                    className="data-[state=active]:bg-[#E1F33F] data-[state=active]:text-[rgba(24,24,27,0.8)] data-[state=active]:shadow-none rounded-none rounded-r-lg py-3 px-4"
                  >
                    <Trophy className="h-4 w-4 mr-1 sm:mr-2 flex-shrink-0" />
                    <span className="text-sm sm:text-base font-medium">Leaderboard</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Trending Slips View */}
            {bottomView === "trending" && (
              <>
                <div className="flex items-center gap-3 mb-6">
                  <div className="rounded-full bg-primary p-2">
                    <Flame className="h-6 w-6" style={{ color: 'rgba(24, 24, 27, 0.8)' }} />
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold">Trending Bet Slips</h2>
                    <p className="text-muted-foreground">
                      Hot picks with the most purchases today
                    </p>
                  </div>
                </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {displayedSlips.map((slip) => (
                <Dialog key={slip.id} open={selectedSlip?.id === slip.id} onOpenChange={(open) => {
                  if (!open) setSelectedSlip(null);
                }}>
                  <DialogTrigger asChild>
                    <button 
                      className="text-left w-full"
                      data-testid={`button-open-slip-${slip.id}`}
                      onClick={() => setSelectedSlip(slip)}
                    >
                      <CompactSlipCard slip={slip} />
                    </button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" data-testid="dialog-slip-detail">
                    <DialogHeader className="shrink-0 p-6 pb-4">
                      {/* Creator Info */}
                      <div 
                        className="flex items-center gap-2 cursor-pointer hover-elevate rounded-md p-2 -m-2"
                        onClick={() => {
                          const tipster = leaderboardData.find(t => t.username === slip.creator.username);
                          const tipsterProfile = tipster || {
                            rank: 999,
                            username: slip.creator.username,
                            winRate: slip.creator.winRate,
                            avgOdds: 0,
                            totalSlips: 0,
                            profit: 0
                          };
                          setSlipBeforeProfile(slip);
                          setSelectedSlip(null);
                          setSelectedTipster(tipsterProfile);
                          setIsProfileDialogOpen(true);
                        }}
                      >
                        <Avatar className="h-16 w-16">
                          <AvatarFallback className="text-xl bg-primary text-[rgba(24,24,27,0.8)]">
                            {slip.creator.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <DialogTitle className="text-base sm:text-lg mb-1 text-left">{slip.creator.username}</DialogTitle>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm text-green-600 font-medium">{slip.creator.winRate}% win rate</span>
                            <Badge variant="default">
                              {leaderboardData.find(t => t.username === slip.creator.username)?.totalSlips || 0} Total Slips
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </DialogHeader>

                    <div className="space-y-6 px-6 overflow-y-auto flex-1 min-h-0">
                      {/* Combined Odds */}
                      <div className="text-center p-4 bg-muted/30 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                        <p className="text-3xl font-bold text-foreground">{slip.odds}x</p>
                      </div>

                      {/* Game Timing */}
                      {slip.matchups && slip.matchups.length > 0 && slip.matchups[0].startTime && (
                        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap pb-2">
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>First game: {slip.matchups[0].startTime}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>Last game: {slip.matchups[slip.matchups.length - 1].startTime}</span>
                          </div>
                        </div>
                      )}

                      {/* Matchups */}
                      {slip.matchups && slip.matchups.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-lg">Matchups</h3>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Lock className="h-4 w-4" />
                              <span>Bets hidden until purchase</span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            {slip.matchups.map((matchup, idx) => (
                              <div key={idx} className="bg-muted/50 rounded-lg p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium">{matchup.event}</span>
                                  {matchup.league && (
                                    <Badge variant="outline" className="shrink-0">
                                      {matchup.league}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Fixed Purchase Button - Detached and Static */}
                    <div className="shrink-0 border-t bg-card p-6 space-y-2 shadow-lg rounded-b-lg">
                      <Link href={`/slip/${slip.id}`}>
                        <Button className="w-full" size="lg" data-testid="button-purchase-dialog">
                          Purchase for $10
                          <ArrowRight className="ml-2 h-5 w-5" />
                        </Button>
                      </Link>
                      <p className="text-xs text-center text-muted-foreground">
                        Auto-refund if bets lose
                      </p>
                    </div>
                  </DialogContent>
                </Dialog>
              ))}
            </div>

                <div className="flex items-center justify-center gap-3 mt-6">
                  {hasMoreSlips && (
                    <Button 
                      variant="outline" 
                      size="lg" 
                      onClick={() => setVisibleSlipRows(prev => prev + 1)}
                      data-testid="button-see-more-slips"
                    >
                      See More Hot Slips
                      <Plus className="ml-2 h-5 w-5" />
                    </Button>
                  )}
                  {visibleSlipRows > 1 && (
                    <Button 
                      variant="outline" 
                      size="lg"
                      onClick={() => setVisibleSlipRows(1)}
                      data-testid="button-show-less-slips"
                    >
                      <Minus className="h-5 w-5" />
                    </Button>
                  )}
                </div>
              </>
            )}

            {/* Leaderboard View */}
            {bottomView === "leaderboard" && (
              <>
                <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-primary p-2">
                      <Trophy className="h-6 w-6 text-primary-foreground" />
                    </div>
                    <div>
                      <h2 className="text-3xl font-bold">Top Tipsters</h2>
                      <p className="text-muted-foreground">
                        Ranked by win rate and average odds
                      </p>
                    </div>
                  </div>

                  {/* Time Period Filter */}
                  <Tabs value={timePeriod} onValueChange={(value) => setTimePeriod(value as "weekly" | "monthly" | "ytd" | "all")}>
                    <TabsList data-testid="tabs-time-period">
                      <TabsTrigger value="weekly" data-testid="tab-weekly">
                        <Calendar className="h-4 w-4 mr-2" />
                        Weekly
                      </TabsTrigger>
                      <TabsTrigger value="monthly" data-testid="tab-monthly">
                        <CalendarDays className="h-4 w-4 mr-2" />
                        Monthly
                      </TabsTrigger>
                      <TabsTrigger value="ytd" data-testid="tab-ytd">
                        <Clock className="h-4 w-4 mr-2" />
                        Year to Date
                      </TabsTrigger>
                      <TabsTrigger value="all" data-testid="tab-all">
                        <Infinity className="h-4 w-4 mr-2" />
                        All Time
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

            {/* Top 3 Champions */}
            <div className="grid grid-cols-3 gap-2 md:gap-4 mb-8">
              {displayedLeaders.slice(0, 3).map((tipster) => {
                const getRankBadgeColor = (rank: number) => {
                  if (rank === 1) return "bg-gradient-to-br from-[#E1F33F] to-[#C5D935]";
                  if (rank === 2) return "bg-gradient-to-br from-[#E1F33F] to-[#C5D935]";
                  if (rank === 3) return "bg-gradient-to-br from-[#E1F33F] to-[#C5D935]";
                  return "bg-primary";
                };

                const getRankSuffix = (rank: number) => {
                  if (rank === 1) return "st";
                  if (rank === 2) return "nd";
                  if (rank === 3) return "rd";
                  return "th";
                };

                return (
                  <Card 
                    key={tipster.rank}
                    className="hover-elevate cursor-pointer relative"
                    onClick={() => {
                      setSelectedTipster(tipster);
                      setIsProfileDialogOpen(true);
                    }}
                    data-testid={`card-champion-${tipster.rank}`}
                  >
                    <CardContent className="p-2 md:p-6 text-center">
                      {/* Rank Badge - Top Left */}
                      <div className="absolute top-1 left-1 md:top-3 md:left-3">
                        <div className={`${getRankBadgeColor(tipster.rank)} text-gray-900 rounded-full w-6 h-6 md:w-10 md:h-10 flex items-center justify-center font-bold shadow-lg text-[9px] md:text-sm`}>
                          {tipster.rank}<sup className="text-[7px] md:text-[10px]">{getRankSuffix(tipster.rank)}</sup>
                        </div>
                      </div>

                      {/* Avatar */}
                      <div className="mt-1 mb-1 md:mt-2 md:mb-4 flex justify-center">
                        <Avatar className="h-12 w-12 md:h-20 md:w-20">
                          <AvatarFallback className="text-sm md:text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                            {tipster.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>

                      {/* Name */}
                      <h3 className="text-[10px] md:text-xl font-bold mb-0.5 md:mb-1 truncate px-1" data-testid={`text-champion-${tipster.rank}`}>
                        {tipster.username}
                      </h3>
                      <p className="text-[9px] md:text-sm text-muted-foreground mb-2 md:mb-4">{tipster.totalSlips} slips</p>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-3 gap-1 md:gap-3 mb-2 md:mb-4">
                        <div>
                          <p className="text-[8px] md:text-xs text-muted-foreground mb-0.5 md:mb-1">Slips</p>
                          <p className="text-xs md:text-lg font-bold">{tipster.totalSlips}</p>
                        </div>
                        <div>
                          <p className="text-[8px] md:text-xs text-muted-foreground mb-0.5 md:mb-1">Win</p>
                          <p className="text-xs md:text-lg font-bold text-green-600">{tipster.winRate}%</p>
                        </div>
                        <div>
                          <p className="text-[8px] md:text-xs text-muted-foreground mb-0.5 md:mb-1">Avg</p>
                          <p className="text-xs md:text-lg font-bold text-foreground">{tipster.avgOdds}x</p>
                        </div>
                      </div>

                      {/* Profile Button */}
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full text-[9px] md:text-sm h-6 md:h-8" 
                        data-testid={`button-profile-${tipster.rank}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTipster(tipster);
                          setIsProfileDialogOpen(true);
                        }}
                      >
                        Profile
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Full Leaderboard Table */}
            <div className="space-y-0 border rounded-lg overflow-hidden">
              {displayedLeaders.map((tipster, index) => (
                <div 
                  key={tipster.rank}
                  className={`flex items-center gap-4 p-4 hover-elevate cursor-pointer ${index !== displayedLeaders.length - 1 ? 'border-b' : ''}`}
                  data-testid={`row-tipster-${tipster.rank}`}
                  onClick={() => {
                    setSelectedTipster(tipster);
                    setIsProfileDialogOpen(true);
                  }}
                >
                  {/* Rank Number */}
                  <div className="text-xl font-bold text-muted-foreground w-8 text-center shrink-0">
                    {tipster.rank}
                  </div>

                  {/* Avatar & Name */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="text-xs bg-primary text-[rgba(24,24,27,0.8)]">
                        {tipster.username.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold truncate" data-testid={`text-tipster-${tipster.rank}`}>
                        {tipster.username}
                      </h4>
                      <p className="text-xs text-muted-foreground">{tipster.totalSlips} slips</p>
                    </div>
                  </div>

                  {/* Slips */}
                  <div className="text-center hidden lg:block w-20">
                    <p className="text-xs text-muted-foreground mb-1">Slips</p>
                    <p className="font-semibold">{tipster.totalSlips}</p>
                  </div>

                  {/* Win Rate */}
                  <div className="text-center hidden sm:block w-24">
                    <p className="text-xs text-muted-foreground mb-1">Win</p>
                    <p className="font-bold text-green-600">{tipster.winRate}%</p>
                  </div>

                  {/* Avg Odds */}
                  <div className="text-center hidden md:block w-24">
                    <p className="text-xs text-muted-foreground mb-1">Avg Odds</p>
                    <p className="font-bold">{tipster.avgOdds}x</p>
                  </div>

                  {/* Total Sales */}
                  <div className="text-right w-28">
                    <p className="text-xs text-muted-foreground mb-1">Total Sales</p>
                    <p className="font-bold text-green-600">${tipster.profit.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>

                <div className="text-center mt-8">
                  <Button 
                    variant="outline" 
                    size="lg" 
                    onClick={() => setShowAllLeaders(!showAllLeaders)}
                    data-testid="button-view-full-leaderboard"
                  >
                    {showAllLeaders ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="py-10 md:py-20 bg-background scroll-mt-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-faq-title">
                Frequently Asked Questions
              </h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto" data-testid="text-faq-subtitle">
                Everything you need to know about Tipster
              </p>
            </div>
            
            <div className="max-w-3xl mx-auto">
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-1" data-testid="faq-item-1">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-1">
                    What is Tipster?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-1">
                    Tipster is a betslip marketplace. Creators build betslips (single or bundled legs) and list them for sale. Buyers purchase a betslip to reveal the picks, then place the bets on their preferred sportsbook.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2" data-testid="faq-item-2">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-2">
                    What if the betslip loses?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-2">
                    If a listed betslip is graded loss, we refund the purchase price of that slip to your Tipster wallet automatically. You only pay when tips win.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3" data-testid="faq-item-3">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-3">
                    How do I create a betslip?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-3">
                    Go to Create Slip. Use filters (sport/league) and real-time odds to add legs, then publish. You can build singles or bundles (accas/parlays) just like major sportsbooks.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4" data-testid="faq-item-4">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-4">
                    Are there platform fees?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-4">
                    Tipster charges no platform fee to buyers or sellers. Tipsters earn 100% of every winning tip sold.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-5" data-testid="faq-item-5">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-5">
                    How are creators ranked?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-5">
                    The leaderboard highlights win rate, average odds, and total sales over a recent window. Only creators with enough settled slips appear to keep rankings fair and transparent.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-6" data-testid="faq-item-6">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-6">
                    Is Tipster a sportsbook?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-6">
                    No. Tipster does not take or settle wagers. We sell access to picks, which you then place yourself on your preferred sportsbook. You are responsible for using the service where lawful and following age requirements.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </section>
      </main>
      
      <Footer />

      {/* User Profile Dialog */}
      <Dialog open={isProfileDialogOpen} onOpenChange={(open) => {
        setIsProfileDialogOpen(open);
        if (!open && slipBeforeProfile) {
          // When closing profile dialog, restore the slip that was open
          setSelectedSlip(slipBeforeProfile);
          setSlipBeforeProfile(null);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col" data-testid="dialog-user-profile">
          {selectedTipster && (
            <>
              <DialogHeader className="pb-4 flex-shrink-0">
                <div className="flex items-start gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                      {selectedTipster.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="text-xl sm:text-3xl mb-2 text-left">{selectedTipster.username}</DialogTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedTipster.rank !== 999 && (
                        <Badge variant="secondary" className="gap-1">
                          <Trophy className="h-3 w-3" />
                          Rank #{selectedTipster.rank}
                        </Badge>
                      )}
                      <Badge variant="default">
                        {selectedTipster.totalSlips} Total Slips
                      </Badge>
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <ScrollArea className="flex-1 -mx-6 px-4 sm:px-6 overflow-auto">
                <div className="space-y-4 sm:space-y-6 py-3 sm:py-4">
                  {/* Stats Grid */}
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3">Performance Stats</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Win Rate</p>
                          <p className="text-lg sm:text-2xl font-bold text-green-600">{selectedTipster.winRate}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Avg Odds</p>
                          <p className="text-lg sm:text-2xl font-bold text-foreground">
                            {selectedTipster.avgOdds > 0 ? `${selectedTipster.avgOdds}x` : 'N/A'}
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Total Slips</p>
                          <p className="text-lg sm:text-2xl font-bold">{selectedTipster.totalSlips}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Total Sales</p>
                          <p className="text-lg sm:text-2xl font-bold text-green-600">${selectedTipster.profit.toLocaleString()}</p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Active Bet Slips */}
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3">Active Bet Slips</h3>
                    {getUserBetSlips(selectedTipster.username).length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {getUserBetSlips(selectedTipster.username).map((slip) => (
                          <Dialog key={slip.id} open={selectedSlip?.id === slip.id} onOpenChange={(open) => {
                            if (!open) setSelectedSlip(null);
                          }}>
                            <DialogTrigger asChild>
                              <div 
                                role="button"
                                tabIndex={0}
                                className="cursor-pointer"
                                data-testid={`button-open-slip-profile-${slip.id}`}
                                onClick={() => setSelectedSlip(slip)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedSlip(slip);
                                  }
                                }}
                              >
                                <CompactSlipCard slip={slip} />
                              </div>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" data-testid="dialog-slip-detail">
                              <DialogHeader className="shrink-0 p-6 pb-4">
                                {/* Creator Info */}
                                <div 
                                  className="flex items-center gap-2 cursor-pointer hover-elevate rounded-md p-2 -m-2"
                                  onClick={() => {
                                    const tipster = leaderboardData.find(t => t.username === slip.creator.username);
                                    const tipsterProfile = tipster || {
                                      rank: 999,
                                      username: slip.creator.username,
                                      winRate: slip.creator.winRate,
                                      avgOdds: 0,
                                      totalSlips: 0,
                                      profit: 0
                                    };
                                    setSelectedSlip(null);
                                    setSelectedTipster(tipsterProfile);
                                    setIsProfileDialogOpen(true);
                                  }}
                                >
                                  <Avatar className="h-16 w-16">
                                    <AvatarFallback className="text-xl bg-primary text-[rgba(24,24,27,0.8)]">
                                      {slip.creator.username.slice(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <DialogTitle className="text-base sm:text-lg mb-1 text-left">{slip.creator.username}</DialogTitle>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-sm text-green-600 font-medium">{slip.creator.winRate}% win rate</span>
                                      <Badge variant="default">
                                        {leaderboardData.find(t => t.username === slip.creator.username)?.totalSlips || 0} Total Slips
                                      </Badge>
                                    </div>
                                  </div>
                                </div>
                              </DialogHeader>

                              <div className="space-y-6 px-6 overflow-y-auto flex-1 min-h-0">
                                {/* Combined Odds */}
                                <div className="text-center p-4 bg-muted/30 rounded-lg">
                                  <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                                  <p className="text-3xl font-bold text-foreground">{slip.odds}x</p>
                                </div>

                                {/* Game Timing */}
                                {slip.matchups && slip.matchups.length > 0 && slip.matchups[0].startTime && (
                                  <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap pb-2">
                                    <div className="flex items-center gap-1">
                                      <Clock className="h-4 w-4" />
                                      <span>First game: {slip.matchups[0].startTime}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <Clock className="h-4 w-4" />
                                      <span>Last game: {slip.matchups[slip.matchups.length - 1].startTime}</span>
                                    </div>
                                  </div>
                                )}

                                {/* Matchups */}
                                {slip.matchups && slip.matchups.length > 0 && (
                                  <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                      <h3 className="font-semibold text-lg">Matchups</h3>
                                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <Lock className="h-4 w-4" />
                                        <span>Bets hidden until purchase</span>
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      {slip.matchups.map((matchup, idx) => (
                                        <div key={idx} className="bg-muted/50 rounded-lg p-3">
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium">{matchup.event}</span>
                                            {matchup.league && (
                                              <Badge variant="outline" className="shrink-0">
                                                {matchup.league}
                                              </Badge>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Fixed Purchase Button */}
                              <div className="shrink-0 border-t bg-card p-6 space-y-2 shadow-lg rounded-b-lg">
                                <Link href={`/slip/${slip.id}`}>
                                  <Button className="w-full" size="lg" data-testid="button-purchase-dialog">
                                    Purchase for $10
                                    <ArrowRight className="ml-2 h-5 w-5" />
                                  </Button>
                                </Link>
                                <p className="text-xs text-center text-muted-foreground">
                                  Auto-refund if bets lose
                                </p>
                              </div>
                            </DialogContent>
                          </Dialog>
                        ))}
                      </div>
                    ) : (
                      <Card>
                        <CardContent className="p-8 text-center text-muted-foreground">
                          <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p>No active bet slips available</p>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Global Dialog for Scattered Icons - Custom Implementation */}
      {selectedSlip && !isProfileDialogOpen && (
        <>
          {/* Custom Overlay */}
          <div 
            className="fixed inset-0 z-50 bg-black/80"
            onClick={() => setSelectedSlip(null)}
            data-testid="dialog-overlay"
          />
          
          {/* Custom Dialog Content */}
          <div 
            className="fixed left-[50%] top-[50%] z-50 w-full max-w-[600px] translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg rounded-lg max-h-[90vh] overflow-y-auto"
            data-testid="dialog-slip-detail-global"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => setSelectedSlip(null)}
              className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              <X className="h-6 w-6" />
              <span className="sr-only">Close</span>
            </button>
            
            {/* Dialog Header */}
            <div className="pb-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-12 w-12 flex-shrink-0">
                    <AvatarFallback className="text-lg bg-primary text-[rgba(24,24,27,0.8)]">
                      {selectedSlip.creator.username.slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left min-w-0">
                    <p className="font-semibold text-base truncate">{selectedSlip.creator.username}</p>
                    <Badge variant="secondary" className="text-xs">
                      {selectedSlip.creator.winRate}% win rate
                    </Badge>
                    <Badge variant="outline" className="text-xs ml-2">
                      {selectedSlip.salesCount || 0} Total Slips
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              {/* Time Info */}
              <div className="flex items-center justify-between text-sm text-muted-foreground gap-4 flex-wrap">
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  <span>First game: {selectedSlip.matchups?.[0]?.startTime || "TBD"}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  <span>Last game: {selectedSlip.matchups?.[selectedSlip.matchups.length - 1]?.startTime || "TBD"}</span>
                </div>
              </div>
              
              {/* Matchups */}
              <div className="space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  Matchups
                  <Lock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground font-normal">Bets hidden until purchase</span>
                </h3>
                {selectedSlip.matchups?.map((matchup, index) => (
                  <Card key={index} className="p-4 bg-muted/30">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium text-sm">{matchup.event}</p>
                        <p className="text-xs text-muted-foreground">{matchup.league}</p>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {matchup.league}
                      </Badge>
                    </div>
                  </Card>
                ))}
              </div>
              
              {/* Bottom Section */}
              <div className="flex justify-between items-center pt-2">
                <div>
                  <p className="text-sm text-muted-foreground">Combined Odds</p>
                  <p className="text-2xl font-bold">{selectedSlip.odds}x</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Price</p>
                  <p className="text-2xl font-bold">${selectedSlip.price}</p>
                </div>
              </div>
              
              <Link href={`/slip/${selectedSlip.id}`} onClick={() => setSelectedSlip(null)}>
                <Button className="w-full" size="lg">
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Purchase for ${selectedSlip.price}
                </Button>
              </Link>
              
              <p className="text-xs text-center text-muted-foreground">Auto-refund if bets lose</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
