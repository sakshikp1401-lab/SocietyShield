select cron.schedule('ss-agreement-overdue','45 3 * * *','select private.agreement_remind()');
