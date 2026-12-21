package com.example.claim.notify;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * Sends plain-text e-mail off the request thread. Without spring.mail.host (local runs, tests) there is no
 * mail sender, and the message is logged instead, so nothing fails for want of a mail server.
 */
@Slf4j
@Service
public class Mailer {

    private final ObjectProvider<JavaMailSender> sender;
    private final String from;

    public Mailer(ObjectProvider<JavaMailSender> sender, @Value("${app.mail.from:claims@gamaworks.example}") String from) {
        this.sender = sender;
        this.from = from;
    }

    @Async
    public void send(String to, String subject, String body) {
        JavaMailSender mail = sender.getIfAvailable();
        if (mail == null) {
            log.info("Mail not configured; would send to={} subject=\"{}\"\n{}", to, subject, body);
            return;
        }
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(from);
        msg.setTo(to);
        msg.setSubject(subject);
        msg.setText(body);
        try {
            mail.send(msg);
        } catch (MailException e) {
            // The claim move already happened; a lost e-mail must not undo it. Logged for follow-up.
            log.warn("Could not send mail to={} subject=\"{}\": {}", to, subject, e.getMessage());
        }
    }
}
